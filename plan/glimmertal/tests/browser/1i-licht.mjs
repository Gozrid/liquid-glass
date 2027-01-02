// 1I · Prüftor „Lichtprobe“ der Phase 1 — Browserlauf durch das echte Spiel:
//   GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/1i-licht.mjs
// Wortlaut (Spielplan): Nachts vom Hofhaus bis zum Bach gehen und dabei dem unbeleuchteten Weg folgen. In einer tiefen Testhöhle
// sind ohne Laterne Boden und Wand in Griffweite erkennbar. Mit Laterne wird auch die nächste Wegbiegung sichtbar.
// Den Bach gibt es noch nicht: Die Strecke ist der Hofweg von path.start bis path.end, dahinter der Probestollen (stollen.js).
//
// Zwei Profile installieren Glimmertal über den lokalen Store wie in 0e.mjs, A legt eine Welt an, B tritt bei. Gemessen wird
// im Bild der echten Partie (echtes Lichtfeld aus world/light.js, echter Renderer, echte Kamera). Hilfen: 1i-licht-mess.mjs.
//  0  Start: beide spielen, gleicher Stand
//  1  Nachtweg: Uhr auf Mitternacht, A geht mit der W-Taste vom Haus den Weg entlang bis path.end. Vier Stationen: Weg und
//     Wiese im Bild unterscheidbar (Ich-Sicht und Schulter), nichts schwarz, Nachthimmel mit Sternen und Mond, HUD zeigt
//     Uhrzeit und Nacht. Vergleich mit Mittag an denselben Punkten.
//  2  Stollen ohne Laterne: durch das Tor die Treppe hinab in den Südgang (Lichtfeld 0/0), dann um die Biegung in den
//     Westgang. Boden und Wand in Griffweite erkennbar, die Biegung neun bis elf Blöcke voraus dunkel.
//  3  Stollen mit Laterne: in der Hand (Taste 4) wird die Biegung deutlich heller. Gesetzt (Rechtsklick, Material −1): das
//     Lichtfeld an der Biegung meldet lokales Licht, die Biegung ist hell. Abgebaut: wieder dunkel, Material zurück.
//  4  Zu zweit: B kommt nach. Ihre Laterne in der Hand beleuchtet den Gang im Bild von A, ihre gesetzte Laterne leuchtet auf
//     beiden Geräten, beide Stände haben denselben Fingerabdruck.
//  5  Beide Kameras im Stollen, Konsole, Bilder und messwerte.json im Laufordner.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, openProfile, desktop, storeInstall, runDir, tally, sleep, mod } from '../lib.mjs';
import { WIN, dbg, until, frames, way, newWorld, connect, head, sameHead, loaded, walkTo, walkPath, probe, figBox, goalBox, wreckBox, dist3, hudClock } from './1i-licht-mess.mjs';

const { tickAt, timeOf } = await import(mod('glimmer/sim/clock.js'));
const { weatherOf } = await import(mod('glimmer/content/farm.js'));

await assertServer();
const run = runDir('1i-licht');
const t = tally();
const metrics = { base: BASE, when: new Date().toISOString(), stations: {}, tunnel: {}, coop: {} };
const logs = [];
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
const fmt = (c) => (c ? `(${c.map((v) => Math.round(v)).join(', ')})` : '–');
const YAW = { south: Math.PI, east: -Math.PI / 2, west: Math.PI / 2, north: 0 };

let A = await openProfile('1i-licht-a', { fresh: true, tag: 'A: ' });
let B = await openProfile('1i-licht-b', { fresh: true, tag: 'B: ' });
const keep = (p) => { logs.push(...p.logs); p.logs.length = 0; };
const shot = (p, name) => p.page.locator(WIN).screenshot({ path: path.join(run.dir, name), type: 'jpeg', quality: 78 }).catch(() => {});
const mode = (p) => dbg(p, (d) => d.stage.camera.mode);
/** Die Morgenkarte bleibt stehen und nimmt jede Taste an sich (B7): mit ihrem Knopf schließen. */
async function closeMorning(p, wait = 0) {
  const done = p.page.locator(`${WIN} .glim-sum [data-act="close"]`);
  if (wait) await done.waitFor({ timeout: wait }).catch(() => {});
  if (await done.count()) await done.click();
}
/** Kameraart über die Taste V umschalten, bis `want` gilt, dann die Überblendung (0,3 s) abwarten. */
async function camera(p, want) {
  await closeMorning(p);
  if (await mode(p) !== want) await p.page.keyboard.press('KeyV');
  if (await mode(p) !== want) throw new Error(`Kameraart ${want} kommt mit der Taste V nicht`);
  await sleep(450);
  await frames(p, 4);
  return mode(p);
}
/** Blick setzen und warten, bis Kamera und Bild stehen. */
async function face(p, yaw, pitch = 0) {
  await dbg(p, (d, [y, pp]) => d.look(y, pp), [yaw, pitch]);
  await sleep(350);
  await frames(p, 6);
}
/** Gezeichnete Figuren als Quader, damit verdeckte Messpunkte erkannt werden. */
const figures = (p) => dbg(p, (d) => {
  const s = d.scene();
  const all = { [d.actorId]: d.me().pos, [d.otherId]: d.other()?.pos };
  return s.actors.map((id) => all[id]).filter(Boolean);
});
/** Leuchtende Schrittziele der Geschichte im Bild, mit dem Auge der Kamera (ihre Größe hängt am Abstand). */
const goals = (p) => dbg(p, (d) => {
  const s = d.scene();
  return (s.marks || []).filter((m) => m.kind === 'goal').map((m) => ({ pos: m.pos, eye: s.view.eye }));
});
/** Der abgestürzte Ballon am Landeplatz (G6), solange er im Bild liegt. */
const wrecks = (p) => dbg(p, (d) => (d.scene().props || []).filter((x) => x.kind === 'ballon').map((x) => ({ pos: x.pos })));
async function look(p, points, opt = {}) {
  const boxes = [...(await figures(p)).map(figBox), ...(await goals(p)).map(goalBox), ...(await wrecks(p)).map(wreckBox)];
  return probe(p, points, { ...opt, boxes });
}
/** Uhr der Gastgeberin vorstellen und warten, bis die Partie die neue Zeit zeigt. */
async function clockTo(tick) {
  const before = await dayNow();
  await dbg(A, (d, k) => d.setClock(k), tick);
  const want = timeOf(tick);
  await until(A, (d, w) => { const x = d.time(); return x.day === w.day && Math.abs(x.minute - w.minute) <= 2; }, want, 5000);
  if (want.day > before) await closeMorning(A, 1500);
  await frames(A, 4);
  return dbg(A, (d) => d.time());
}
const dayNow = async () => (await dbg(A, (d) => d.time())).day;

try {
  // ====================================================================
  // 0 · Start: Store, Welt, Beitritt
  // ====================================================================
  await Promise.all([desktop(A.page), desktop(B.page)]);
  const freshA = await storeInstall(A.page);
  const freshB = await storeInstall(B.page);
  t.check('A und B: Glimmertal aus dem Store geladen und geöffnet', freshA && freshB);
  await newWorld(A, 'Lichtprobe');
  await B.page.click(way('join'));
  const link = await connect(A, B);
  t.check('A legt die Welt „Lichtprobe“ an, B tritt bei, beide spielen', link.ok, `${link.ms} ms`);
  t.check('gleicher Stand nach dem Abgleich', sameHead(await head(A), await head(B)));
  const [sA, sB] = [await loaded(A), await loaded(B)];
  t.check('beide: Welt aufgebaut (Worker, alle Teilstücke)', !!sA && !!sB && sA.mode === 'worker', sA ? `${sA.chunks} Teilstücke, ${sA.triangles} Dreiecke` : 'nicht fertig');
  const places = await dbg(A, (d) => [d.block(-2, 19, -5), d.block(15, 19, 1), d.block(18, 22, 1), d.block(26, 13, 8), d.block(26, 12, 8), d.block(16, 13, 12)]);
  t.check('Hofweg, Tor und Probestollen liegen in der Welt', places.join() === 'block.stone,block.stone,block.plank,block.air,block.stone,block.air', places.join());
  metrics.renderer = await A.page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER) || null;
  });
  t.note(`Grafik: ${metrics.renderer}`);

  // ====================================================================
  // 1 · Nachtweg
  // ====================================================================
  // B geht aus dem Bild: einige Schritte nach Osten, weg vom Weg (Gast, echte Tasten)
  const bAway = await walkTo(B, [4.5, 20, -3.5], { guest: true });
  t.check('B geht als Gast mit der W-Taste aus dem Bild (Gastgeberin rechnet)', bAway.ok, `${bAway.ms} ms, bei ${bAway.pos.map((v) => v.toFixed(2)).join(', ')}`);

  const midnight1 = tickAt(1, 0);
  const tm = await clockTo(midnight1);
  const hudN = await hudClock(A);
  t.check('Uhr auf Mitternacht gestellt: Partie zeigt Tag 1, 00:0x', tm.day === 1 && tm.hour === 0, tm.label);
  t.check('HUD zeigt Uhrzeit, Tag und Nacht (Mondsymbol)', !hudN.hidden && /^00:0\d/.test(hudN.text) && /Tag 1/.test(hudN.text) && hudN.night === 'true' && /^Nacht/.test(hudN.aria), `${hudN.text} · ${hudN.aria}`);

  // Stationen auf dem Weg: Standplatz (Zellmitte), Blickrichtung, Weg- und Wiesenpunkte k Blöcke voraus (Oberseite y = 20)
  const STATIONS = [
    { id: 'P1', name: 'vor der Haustür (path.start)', at: [-1.5, 20, -4.5], dir: [0, 0, 1], yaw: YAW.south },
    { id: 'P2', name: 'am Wegknick', at: [-1.5, 20, 1.5], dir: [1, 0, 0], yaw: YAW.east },
    { id: 'P3', name: 'Wegmitte', at: [6.5, 20, 1.5], dir: [1, 0, 0], yaw: YAW.east },
    { id: 'P4', name: 'Wegende (path.end) vor dem Stollentor', at: [15.5, 20, 1.5], dir: [1, 0, 0], yaw: YAW.east },
  ];
  const AHEAD = [2, 3, 4, 6, 8, 11];
  /** Messpunkte einer Station: Weg k voraus, Wiese zwei Zellen links und rechts daneben. Nur echte Stein- bzw. Graszellen. */
  async function stationPoints(st) {
    const side = [-st.dir[2], 0, st.dir[0]];
    const cands = {};
    for (const k of AHEAD) {
      const c = [st.at[0] + st.dir[0] * k, 20, st.at[2] + st.dir[2] * k];
      cands[`weg${k}`] = c;
      cands[`wieseL${k}`] = [c[0] - side[0] * 2, 20, c[2] - side[2] * 2];
      cands[`wieseR${k}`] = [c[0] + side[0] * 2, 20, c[2] + side[2] * 2];
    }
    const kinds = await dbg(A, (d, cs) => Object.fromEntries(Object.entries(cs).map(([n, c]) => [n, [d.block(Math.floor(c[0]), 19, Math.floor(c[2])), d.block(Math.floor(c[0]), 20, Math.floor(c[2]))]])), cands);
    const out = {};
    for (const [n, c] of Object.entries(cands)) {
      const [ground, above] = kinds[n];
      if (above !== 'block.air') continue;
      if (n.startsWith('weg') && ground === 'block.stone') out[n] = c;
      if (n.startsWith('wiese') && ground === 'block.grass') out[n] = c;
    }
    return out;
  }
  /** Paare Weg/Wiese im selben Abstand, beide sichtbar und nicht von einer Figur verdeckt. */
  function pairs(pr) {
    const list = [];
    for (const k of AHEAD) {
      const w = pr.points[`weg${k}`];
      if (!w || w.hidden || !w.rgb) continue;
      for (const s of ['R', 'L']) {
        const g = pr.points[`wiese${s}${k}`];
        if (!g || g.hidden || !g.rgb) continue;
        list.push({ k, side: s, weg: w, wiese: g, dE: dist3(w.rgb, g.rgb), dL: w.luma - g.luma });
        break;
      }
    }
    return list;
  }
  /** Eine Station in beiden Kameraarten messen. */
  async function measure(st, pts, pitch) {
    const out = {};
    for (const m of ['first', 'shoulder']) {
      await camera(A, m);
      await face(A, st.yaw, pitch);
      out[m] = await look(A, pts, { r: m === 'first' ? 4 : 2 });
    }
    return out;
  }
  /**
   * Der abgestürzte Ballon (G6) liegt bis zum Prologschritt saat auf dem Hofweg, genau über den Messpunkten von P2. Er weicht, sobald
   * jemand auf seiner Fläche baut: A setzt am Rand ein Brett ins Gras, abseits von Weg und Messpunkten.
   */
  async function clearWreck(st) {
    const cell = [0, 20, -2];
    const there = (await wrecks(A)).length;
    await camera(A, 'first');
    await A.page.keyboard.press('1');
    const [dx, dz] = [cell[0] + 0.5 - st.at[0], cell[2] + 0.5 - st.at[2]];
    await face(A, Math.atan2(-dx, -dz), -Math.atan2(1.62, Math.hypot(dx, dz)));
    const box = await A.page.locator(`${WIN} .glim-play canvas`).boundingBox();
    await A.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
    const set = await until(A, (d, c) => d.block(...c) === 'block.plank', cell);
    const gone = await until(A, (d) => !(d.scene().props || []).some((x) => x.kind === 'ballon'));
    t.check('P2: Der abgestürzte Ballon liegt auf dem Hofweg und weicht, sobald jemand auf seiner Fläche baut', there === 1 && !!set && !!gone, `vorher ${there}, Brett bei ${cell.join(', ')} ${set ? 'gesetzt' : 'fehlt'}, Ballon ${gone ? 'weg' : 'noch da'}`);
  }
  const PITCH = -0.32;
  const walked = [];
  const worldSeed = await dbg(A, d => d.sim.readState().seed);
  let routeFrom = null;
  for (const st of STATIONS) {
    // Gehen: über den Weg zur Station (P1: von spawn.1 zum Weg und zur Tür)
    const route = st.id === 'P1' ? [[-1.5, 20, -2.5], st.at] : st.id === 'P2' ? [st.at] : [st.at];
    await camera(A, 'shoulder');
    const w = await walkPath(A, route);
    walked.push({ id: st.id, ...w, from: routeFrom });
    routeFrom = st.at;
    const onPath = await dbg(A, (d) => { const p = d.me().pos; return d.block(Math.floor(p[0]), Math.floor(p[1]) - 1, Math.floor(p[2])); });
    t.check(`${st.id} ${st.name}: A geht mit der W-Taste dorthin und steht auf dem Weg`, w.ok && onPath === 'block.stone' && Math.hypot(w.pos[0] - st.at[0], w.pos[2] - st.at[2]) < 0.45,
      `${(w.ms / 1000).toFixed(1)} s, ${w.jumps} Sprünge, bei ${w.pos.map((v) => v.toFixed(2)).join(', ')}, darunter ${onPath}`);
    if (st.id === 'P2') await clearWreck(st);
    const pts = await stationPoints(st);
    const night = await measure(st, pts, PITCH);
    const nTime = await dbg(A, (d) => d.time());
    const hudNight = await hudClock(A);
    if (st.id === 'P1' || st.id === 'P2') await shot(A, `1-nachtweg-${st.id.toLowerCase()}-schulter.jpg`);
    if (st.id === 'P3') { await camera(A, 'first'); await face(A, st.yaw, PITCH); await shot(A, '1-nachtweg-p3-ich.jpg'); }
    // Mittag an denselben Punkten (nächster Tag), danach Mitternacht desselben Tags: die Uhr geht nur vor
    // Die Sternpixelprobe vergleicht klaren Himmel. Regen, Nebel und Gewitter
    // dämpfen die Sterne absichtlich und werden im Hofjahr separat geprüft.
    let clearDay = (await dayNow()) + 1;
    while (weatherOf(worldSeed, clearDay) !== 'sun') clearDay++;
    const noonT = await clockTo(tickAt(clearDay, 12));
    const noon = await measure(st, pts, PITCH);
    const hudNoon = await hudClock(A);
    if (st.id === 'P2') { await camera(A, 'shoulder'); await face(A, st.yaw, PITCH); await shot(A, '1-mittag-p2-schulter.jpg'); }
    await clockTo(tickAt(clearDay, 0));

    // Schulterkamera: Abstand zum Kopf und ob die eigene Figur gezeichnet wurde (vor einer Wand rückt die Kamera heran)
    const me = await dbg(A, (d) => ({ id: d.actorId, pos: d.me().pos }));
    const sv = night.shoulder.view;
    const camHead = Math.hypot(sv.eye[0] - me.pos[0], sv.eye[1] - me.pos[1] - 1.62, sv.eye[2] - me.pos[2]);
    const selfDrawn = night.shoulder.actors.includes(me.id);
    const res = { at: st.at, walk: w, time: { night: nTime.label, noon: noonT.label }, camHead: r1(camHead), selfDrawn, modes: {} };
    for (const m of ['first', 'shoulder']) {
      const pn = pairs(night[m]);
      const pd = pairs(noon[m]);
      res.modes[m] = {
        pairs: pn.map((p) => {
          const day2 = pd.find((q) => q.k === p.k && q.side === p.side);
          return { k: p.k, side: p.side, weg: p.weg.rgb, wiese: p.wiese.rgb, lWeg: p.weg.luma, lWiese: p.wiese.luma, dE: r1(p.dE), dL: r1(p.dL),
            noon: day2 ? { weg: day2.weg.rgb, wiese: day2.wiese.rgb, lWeg: day2.weg.luma, lWiese: day2.wiese.luma, dE: r1(day2.dE) } : null };
        }),
        black: night[m].black, stars: night[m].stars, starsNoon: noon[m].stars, hiddenPoints: Object.entries(night[m].points).filter(([, v]) => v.hidden).map(([n]) => n),
      };
    }
    res.sky = { night: night.first.sky, noon: { light: noon.first.sky.light, sun: noon.first.sky.sun, moon: noon.first.sky.moon, stars: noon.first.sky.stars } };
    res.hud = { night: hudNight, noon: hudNoon };
    metrics.stations[st.id] = res;

    const F = res.modes.first.pairs;
    const S = res.modes.shoulder.pairs;
    const all = [...F, ...S];
    const near = F.filter((p) => p.k <= 6);
    // In der Schulterkamera steht die eigene Figur vor dem Weg: sichtbar bleibt er erst über ihrem Kopf (ab etwa 8 Blöcken).
    // Vor dem Haus (P1, Kamera rückt an die Wand) und vor dem Tor (P4, Weg endet nach zwei Platten) gibt es dort keinen Weg.
    const wantS = st.id === 'P2' || st.id === 'P3' ? 1 : 0;
    t.check(`${st.id}: Messpunkte auf Weg und Wiese im Bild, nicht von Figuren oder Schrittzielen verdeckt`, F.length >= 1 && S.length >= wantS,
      `Ich-Sicht ${F.map((p) => p.k).join('/')} Blöcke voraus, Schulter ${S.map((p) => p.k).join('/')}; verdeckt: ${res.modes.shoulder.hiddenPoints.join(' ') || 'keiner'}`);
    t.check(`${st.id}: Weg und Wiese nachts unterscheidbar (Farbabstand ≥ 15, Ich-Sicht bis 6 Blöcke)`, near.length >= 1 && near.every((p) => p.dE >= 15),
      near.map((p) => `${p.k}: Weg ${fmt(p.weg)} / Wiese ${fmt(p.wiese)} ΔE ${p.dE}`).join(' · '));
    t.check(`${st.id}: auch weiter voraus und in der Schulterkamera unterscheidbar (Farbabstand ≥ 10)`, all.every((p) => p.dE >= 10),
      all.map((p) => `${p.k}:${p.dE}`).join(' '));
    t.check(`${st.id}: nichts ist schwarz (Weg und Wiese Helligkeit ≥ 15, < 0,5 % fast schwarze Pixel)`, all.every((p) => p.lWeg >= 15 && p.lWiese >= 15) && res.modes.first.black < 0.005 && res.modes.shoulder.black < 0.005,
      `Helligkeit min ${Math.min(...all.map((p) => Math.min(p.lWeg, p.lWiese)))}, schwarz ${(res.modes.first.black * 100).toFixed(2)} / ${(res.modes.shoulder.black * 100).toFixed(2)} %`);
    const sk = res.sky.night;
    t.check(`${st.id}: Himmel zeigt Nacht (skyAt: Sterne, Mond, keine Sonne, Licht 0,4) und Sterne im Bild`, sk.stars > 0.99 && !!sk.moon && !sk.sun && Math.abs(sk.light - 0.4) < 1e-9
      && res.modes.shoulder.stars >= 30 && res.modes.shoulder.starsNoon === 0, `${nTime.label}: ${res.modes.shoulder.stars} Sternpixel nachts, ${res.modes.shoulder.starsNoon} mittags`);
    const ratio = all.filter((p) => p.noon).map((p) => Math.min(p.noon.lWeg / p.lWeg, p.noon.lWiese / p.lWiese));
    t.check(`${st.id}: mittags an denselben Punkten mindestens doppelt so hell, Weg und Wiese weiter unterscheidbar`, ratio.length >= 1 && ratio.every((v) => v >= 2) && all.every((p) => !p.noon || p.noon.dE >= 10),
      `${noonT.label} Tag ${noonT.day}: Verhältnis Mittag/Nacht ${ratio.map((v) => v.toFixed(1)).join(' ')}`);
    t.check(`${st.id}: Schulterkamera ${camHead < 1.2 ? 'dicht am Kopf: eigene Figur ausgeblendet' : 'frei: eigene Figur im Bild'}`, camHead < 1.2 ? !selfDrawn : selfDrawn,
      `Kamera ${camHead.toFixed(2)} vom Kopf, Figur ${selfDrawn ? 'gezeichnet' : 'ausgeblendet'}`);
    t.check(`${st.id}: HUD nachts mit Mond, mittags ohne`, hudNight.night === 'true' && /^0\d:\d\d/.test(hudNight.text) && hudNoon.night === 'false' && /^12:\d\d/.test(hudNoon.text),
      `${hudNight.text} → ${hudNoon.text}`);
  }
  await camera(A, 'shoulder');
  keep(A); keep(B);

  // ====================================================================
  // 2 · Stollen ohne Laterne
  // ====================================================================
  const T1 = [26.0, 13, 9.5];
  const T2 = [16.5, 13, 11.5];
  const intoTunnel = [[17.5, 20, 2.0], [18.6, 19, 2.0], [24.5, 13, 2.0], [26.0, 13, 2.0]];
  const down = await walkPath(A, [...intoTunnel, T1]);
  const tPos = await dbg(A, (d) => d.me().pos);
  t.check('A geht durch das Tor die Treppe hinab in den Südgang (W-Taste)', down.ok && Math.abs(tPos[1] - 13) < 0.01 && Math.hypot(tPos[0] - T1[0], tPos[2] - T1[2]) < 0.45,
    `${(down.ms / 1000).toFixed(1)} s, ${down.jumps} Sprünge, bei ${tPos.map((v) => v.toFixed(2)).join(', ')}`);
  // Zellen der Figur (Füße, Kopf) und der Gang bis zur Biegung in Fuß- und Kopfhöhe
  const fieldT1 = await dbg(A, (d) => { const out = {}; for (let z = 9; z <= 12; z++) for (let x = 25; x <= 26; x++) for (let y = 13; y <= 14; y++) out[`${x},${y},${z}`] = d.light(x, y, z); return out; });
  const litT1 = Object.entries(fieldT1).filter(([, l]) => l.sky || l.local);
  t.check('Südgang ab z 9: Lichtfeld meldet an der Figur und bis zur Biegung { sky: 0, local: 0 }', litT1.length === 0 && fieldT1['26,13,9'].sky === 0,
    litT1.length ? `noch Licht: ${litT1.map(([k, l]) => `${k} ${l.sky}/${l.local}`).join(', ')}` : `Füße ${JSON.stringify(fieldT1['26,13,9'])}, Kopf ${JSON.stringify(fieldT1['26,14,9'])}`);
  const stairs = await dbg(A, (d) => [3, 5, 7, 8].map((z) => [z, d.light(25, 13, z), d.light(26, 13, z)]));
  metrics.tunnel.skyInSouthGang = stairs;
  t.note(`Himmelslicht im Südgang am Fuß der Treppe: ${stairs.map(([z, a, b]) => `z ${z}: ${a.sky}/${b.sky}`).join(', ')}`);

  // T1: Blick nach Süden, Boden und Wände in Griffweite
  const P_T1 = {
    boden1: [26.0, 13.0, 11.0], boden2: [25.6, 13.0, 12.2],
    wandO: [27.0, 14.0, 11.0], wandW: [25.0, 14.0, 10.6], wandS: [26.0, 14.2, 13.0],
  };
  await camera(A, 'first');
  await face(A, YAW.south, -0.25);
  const t1 = { first: await look(A, P_T1, { r: 4 }) };
  await shot(A, '2-suedgang-ich.jpg');
  await camera(A, 'shoulder');
  await face(A, YAW.south, -0.25);
  t1.shoulder = await look(A, P_T1, { r: 3 });
  // Zielrahmen und Fadenkreuz: Der Zielblock liegt in beiden Kameraarten unter der Bildmitte (technik.md 9.4, converge)
  async function crossOnTarget(p) {
    const tg = await dbg(p, (d) => d.target());
    if (!tg) return { ok: false, tg };
    const [x, y, z] = tg.hit;
    const corners = {};
    for (const dx of [0, 1]) for (const dy of [0, 1]) for (const dz of [0, 1]) corners[`${dx}${dy}${dz}`] = [x + dx, y + dy, z + dz];
    const pr = await probe(p, corners, { r: 0 });
    const at = Object.values(pr.points).map((v) => v.at).filter(Boolean);
    const rect = [Math.min(...at.map((a) => a[0])), Math.min(...at.map((a) => a[1])), Math.max(...at.map((a) => a[0])), Math.max(...at.map((a) => a[1]))];
    const c = [pr.w / 2, pr.h / 2];
    return { ok: at.length === 8 && c[0] >= rect[0] - 2 && c[0] <= rect[2] + 2 && c[1] >= rect[1] - 2 && c[1] <= rect[3] + 2, hit: tg.hit, rect, centre: c };
  }
  await camera(A, 'first');
  await face(A, YAW.south, -0.25);
  const crossFirst = await crossOnTarget(A);
  await camera(A, 'shoulder');
  await face(A, YAW.south, -0.25);
  const crossShoulder = await crossOnTarget(A);
  t.check('T1: Zielrahmen liegt in Ich-Sicht und Schulterkamera um das Fadenkreuz (derselbe Block)', crossFirst.ok && crossShoulder.ok && crossFirst.hit.join() === crossShoulder.hit.join(),
    `Block ${crossFirst.hit?.join()}, Rahmen ${crossFirst.rect?.join(',')} / ${crossShoulder.rect?.join(',')}, Mitte ${crossFirst.centre?.join(',')}`);
  metrics.tunnel.T1 = { cross: { first: crossFirst, shoulder: crossShoulder }, pos: tPos, field: fieldT1['26,13,9'], first: t1.first.points, shoulder: t1.shoulder.points, black: [t1.first.black, t1.shoulder.black], lights: t1.first.lights };
  const vis = (pr) => Object.entries(pr.points).filter(([, v]) => !v.hidden && v.rgb);
  const t1v = vis(t1.first);
  t.check('T1 Südgang, Ich-Sicht: Boden und Wände in Griffweite heller als Schwarz (Helligkeit ≥ 12)', t1v.length >= 4 && t1v.every(([, v]) => v.luma >= 12),
    t1v.map(([n, v]) => `${n} ${v.luma}`).join(' · '));
  const t1s = vis(t1.shoulder);
  t.check('T1 Südgang, Schulterkamera: dasselbe, soweit nicht von der Figur verdeckt', t1s.length >= 1 && t1s.every(([, v]) => v.luma >= 12), t1s.map(([n, v]) => `${n} ${v.luma}`).join(' · '));

  // T2: um die Biegung in den Westgang, zurück nach Osten blicken: die Biegung liegt 9 bis 11 Blöcke voraus
  const toT2 = await walkPath(A, [[26.0, 13, 12.0], [21.5, 13, 11.6], T2], { tol: 0.15 });
  const t2Pos = await dbg(A, (d) => d.me().pos);
  t.check('A geht um die Biegung in den Westgang über die Teilstückgrenze x 16', toT2.ok && Math.hypot(t2Pos[0] - T2[0], t2Pos[2] - T2[2]) < 0.45, t2Pos.map((v) => v.toFixed(2)).join(', '));
  const fieldT2 = await dbg(A, (d) => { const out = []; for (let x = 16; x <= 26; x++) for (let z = 11; z <= 12; z++) for (let y = 13; y <= 15; y++) { const l = d.light(x, y, z); if (l.sky || l.local) out.push([x, y, z, l]); } return out; });
  t.check('Westgang und Biegung: Lichtfeld überall { sky: 0, local: 0 }', fieldT2.length === 0, JSON.stringify(fieldT2.slice(0, 3)));
  const P_T2 = {
    boden3: [19.5, 13.0, 11.6], boden4: [20.5, 13.0, 12.2], wandN: [19.5, 14.0, 11.0], wandS: [19.5, 14.0, 13.0],
    biegungBoden: [25.5, 13.0, 12.0], biegungWand: [27.0, 14.2, 11.6], biegungWand2: [27.0, 13.6, 12.4],
  };
  const NEAR = ['boden3', 'boden4', 'wandN', 'wandS'];
  const BEND = ['biegungBoden', 'biegungWand', 'biegungWand2'];
  const avg = (pr, names) => { const v = names.map((n) => pr.points[n]).filter((p) => p && !p.hidden && p.rgb); return v.length ? v.reduce((s, p) => s + p.luma, 0) / v.length : null; };
  const reach = (pr) => NEAR.map((n) => pr.points[n]).filter((p) => p && !p.hidden && p.rgb);
  /** T2 messen: Ich-Sicht dreimal hintereinander (springt das Licht?), dazu Schulterkamera auf Wunsch. */
  async function atT2(p = A, { shoulder = false, file = null, sfile = null, yaw = YAW.east } = {}) {
    await camera(p, 'first');
    await face(p, yaw, -0.12);
    const runs = [];
    for (let i = 0; i < 3; i++) { runs.push(await look(p, P_T2, { r: 4 })); await sleep(120); }
    const first = runs[0];
    const bend = runs.map((x) => avg(x, BEND));
    const out = { first, bend: avg(first, BEND), near: avg(first, NEAR), jitter: Math.max(...bend) - Math.min(...bend), lights: first.lights };
    if (file) await shot(p, file);
    if (shoulder) {
      await camera(p, 'shoulder');
      await face(p, yaw, -0.12);
      out.shoulder = await look(p, P_T2, { r: 3 });
      out.sBend = avg(out.shoulder, BEND);
      if (sfile) await shot(p, sfile);
      await camera(p, 'first');
    }
    return out;
  }
  const summary = (m) => ({ near: r1(m.near), bend: r1(m.bend), jitter: r1(m.jitter), sBend: r1(m.sBend), points: Object.fromEntries(Object.entries(m.first.points).map(([n, v]) => [n, { rgb: v.rgb, luma: v.luma, hidden: v.hidden }])), lights: m.lights });

  await A.page.keyboard.press('Digit1');
  const base = await atT2(A, { shoulder: true, file: '3-westgang-ohne-ich.jpg', sfile: '3-westgang-ohne-schulter.jpg' });
  metrics.tunnel.T2 = { pos: t2Pos, without: summary(base) };
  const nearV = reach(base.first);
  t.check('T2 ohne Laterne: Boden und Wand in Griffweite (2 bis 4 Blöcke) erkennbar, Helligkeit ≥ 12', nearV.length === 4 && nearV.every((p) => p.luma >= 12),
    NEAR.map((n) => `${n} ${base.first.points[n].luma} ${fmt(base.first.points[n].rgb)}`).join(' · '));
  t.check('T2 ohne Laterne: Griffweite deutlich heller als die Tiefe (≥ 1,25-fach und ≥ 4 Stufen)', base.near >= base.bend * 1.25 && base.near - base.bend >= 4,
    `Griffweite ${r1(base.near)}, Biegung ${r1(base.bend)}`);
  const fw = base.first.points;
  t.check('T2 ohne Laterne: Boden und Wand voneinander unterscheidbar (Farbabstand ≥ 4)', dist3(fw.boden3.rgb, fw.wandN.rgb) >= 4 || dist3(fw.boden4.rgb, fw.wandS.rgb) >= 4,
    `Boden/Wand ΔE ${r1(dist3(fw.boden3.rgb, fw.wandN.rgb))} und ${r1(dist3(fw.boden4.rgb, fw.wandS.rgb))}`);
  t.check('T2 ohne Laterne: die Biegung 9 bis 11 Blöcke voraus ist dunkel (Helligkeit ≤ 22, nicht schwarz)', base.bend <= 22 && base.bend >= 5, `Biegung ${r1(base.bend)}`);
  t.check('T2: Licht steht still (drei Bilder, Schwankung an der Biegung ≤ 1,5)', base.jitter <= 1.5, `${r1(base.jitter)}`);
  t.check('T2 Schulterkamera ohne Laterne: Biegung im Bild und dunkel', base.sBend != null && base.sBend <= 24, `Biegung ${r1(base.sBend)}, verdeckt: ${Object.entries(base.shoulder.points).filter(([, v]) => v.hidden).map(([n]) => n).join(' ') || 'keiner'}`);
  keep(A); keep(B);

  // ====================================================================
  // 3 · Stollen mit Laterne
  // ====================================================================
  // 3a · in der Hand
  await A.page.keyboard.press('Digit4');
  await frames(A, 3);
  const heldA = await dbg(A, (d) => d.held()[d.actorId]);
  const hand = await atT2(A, { shoulder: true, file: '4-laterne-hand-ich.jpg' });
  metrics.tunnel.T2.hand = summary(hand);
  const handLight = hand.lights.find((l) => l.radius === 14 && l.strength === 1);
  t.check('Taste 4 wählt die Laterne, sie leuchtet in der Hand (Punktlicht Radius 14)', heldA === 'block.lantern' && !!handLight, JSON.stringify(handLight));
  t.check('Laterne in der Hand: Biegung deutlich heller (≥ 2-fach und ≥ +15)', hand.bend >= base.bend * 2 && hand.bend - base.bend >= 15, `${r1(base.bend)} → ${r1(hand.bend)}`);
  t.check('Laterne in der Hand: auch in der Schulterkamera heller (≥ 1,8-fach)', hand.sBend >= base.sBend * 1.8, `${r1(base.sBend)} → ${r1(hand.sBend)}`);
  t.check('Laterne in der Hand: Licht steht still (Schwankung ≤ 1,5)', hand.jitter <= 1.5, `${r1(hand.jitter)}`);

  // 3b · setzen: an die Decke zwischen Figur und Biegung, Rechtsklick wie eine Spielerin
  const CEIL = { hit: [20, 16, 11], cell: [20, 15, 11] };
  const itemsBefore = await dbg(A, (d) => d.items()['block.lantern']);
  await camera(A, 'first');
  await face(A, YAW.east, Math.atan2(16 - 14.62, 20.5 - T2[0]));
  const aimL = await dbg(A, (d) => d.target());
  t.check('A zielt an die Decke: Zielblock und freie Zelle darunter in Reichweite', aimL?.hit?.join() === CEIL.hit.join() && aimL.adjacent?.join() === CEIL.cell.join() && aimL.canPlace, JSON.stringify(aimL));
  const box = await A.page.locator(`${WIN} .glim-play canvas`).boundingBox();
  await A.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
  const placed = await until(A, (d, c) => d.block(...c) === 'block.lantern', CEIL.cell);
  const seenB = await until(B, (d, c) => d.block(...c) === 'block.lantern', CEIL.cell);
  const itemsAfter = await dbg(A, (d) => d.items()['block.lantern']);
  t.check('Rechtsklick setzt die Laterne, Material nimmt ab, B sieht sie', !!placed && !!seenB && itemsAfter === itemsBefore - 1, `Laternen ${itemsBefore} → ${itemsAfter}`);
  const bendField = (p) => dbg(p, (d) => ({ boden: d.light(25, 13, 11), ecke: d.light(26, 13, 12), wand: d.light(26, 14, 11) }));
  const fA = await bendField(A);
  const fB = await bendField(B);
  t.check('gesetzte Laterne: Lichtfeld an der Biegung meldet lokales Licht > 0 (A und B gleich)', fA.boden.local > 0 && fA.ecke.local > 0 && JSON.stringify(fA) === JSON.stringify(fB), JSON.stringify(fA));
  await A.page.keyboard.press('Digit1');
  const set = await atT2(A, { shoulder: true, file: '5-laterne-gesetzt-ich.jpg' });
  metrics.tunnel.T2.placed = { field: fA, ...summary(set) };
  t.check('gesetzte Laterne (Planke in der Hand): Biegung im Bild sichtbar heller (≥ 1,5-fach und ≥ +10)', set.bend >= base.bend * 1.5 && set.bend - base.bend >= 10 && !set.lights.some((l) => l.radius === 14),
    `${r1(base.bend)} → ${r1(set.bend)}, Punktlichter ${set.lights.length}`);
  t.check('gesetzte Laterne: auch in der Schulterkamera', set.sBend >= base.sBend * 1.4, `${r1(base.sBend)} → ${r1(set.sBend)}`);

  // 3c · abbauen: auf die Laterne zielen, Linksklick
  await face(A, YAW.east, Math.atan2(15.5 - 14.62, 20.5 - T2[0]));
  const aimB = await dbg(A, (d) => d.target());
  await A.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'left' });
  let gone = await until(A, (d, c) => d.block(...c) === 'block.air', CEIL.cell, 3000);
  let breakWay = 'Linksklick';
  if (!gone) { breakWay = 'debug.act(\'break\') (Linksklick ohne Wirkung)'; await dbg(A, (d) => d.act('break')); gone = await until(A, (d, c) => d.block(...c) === 'block.air', CEIL.cell); }
  metrics.tunnel.breakWay = breakWay;
  const itemsBack = await dbg(A, (d) => d.items()['block.lantern']);
  const fGone = await bendField(A);
  t.check(`Laterne abgebaut (${breakWay}): zurück im Material, Lichtfeld an der Biegung wieder 0`, aimB?.hit?.join() === CEIL.cell.join() && !!gone && itemsBack === itemsBefore && fGone.boden.local === 0 && fGone.ecke.local === 0,
    `Laternen ${itemsBack}, Feld ${JSON.stringify(fGone.boden)}`);
  await sleep(300);
  const again = await atT2(A);
  metrics.tunnel.T2.after = summary(again);
  t.check('nach dem Abbauen ist die Biegung wieder dunkel (wie vorher ±2)', Math.abs(again.bend - base.bend) <= 2, `${r1(base.bend)} / ${r1(again.bend)}`);
  keep(A); keep(B);

  // ====================================================================
  // 4 · Zu zweit
  // ====================================================================
  const T2B = [16.5, 13, 12.5];
  const bWalk = await walkPath(B, [[15.5, 20, 1.5], ...intoTunnel, [26.0, 13, 12.2], [19.5, 13, 12.5], T2B], { guest: true, timeout: 40000 });
  const bPos = await dbg(B, (d) => d.me().pos);
  const bAtA = await dbg(A, (d) => d.other().pos);
  t.check('B geht als Gast den Weg durch das Tor bis neben A in den Westgang', bWalk.ok && Math.hypot(bPos[0] - T2B[0], bPos[2] - T2B[2]) < 0.5 && dist3(bPos, bAtA) < 0.1,
    `${(bWalk.ms / 1000).toFixed(1)} s, ${bWalk.jumps} Sprünge, bei ${bPos.map((v) => v.toFixed(2)).join(', ')}`);
  await face(B, YAW.east, -0.12);
  const duo0 = await atT2(A);
  t.check('A: B steht neben A außerhalb des Bilds, Biegung dunkel wie vorher (±3)', Math.abs(duo0.bend - base.bend) <= 3, `${r1(duo0.bend)}`);

  await B.page.keyboard.press('Digit4');
  const heldBatA = await until(A, (d) => d.held()[d.otherId] === 'block.lantern');
  await sleep(300);
  const duoHand = await atT2(A, { file: '6-zweit-laterne-b-bei-a-ich.jpg' });
  const lightB = duoHand.lights.find((l) => l.radius === 14);
  metrics.coop.handB = { atA: summary(duoHand), light: lightB };
  t.check('A erfährt, dass B die Laterne hält, und zeichnet ihr Licht an B', !!heldBatA && !!lightB && Math.hypot(lightB.pos[0] - bAtA[0], lightB.pos[2] - bAtA[2]) < 0.2, JSON.stringify(lightB));
  t.check('Laterne in der Hand von B: Biegung im Bild von A deutlich heller (≥ 2-fach und ≥ +15)', duoHand.bend >= duo0.bend * 2 && duoHand.bend - duo0.bend >= 15, `${r1(duo0.bend)} → ${r1(duoHand.bend)}`);
  t.check('Licht von B steht im Bild von A still (Schwankung ≤ 1,5)', duoHand.jitter <= 1.5, `${r1(duoHand.jitter)}`);
  const bOwn = await atT2(B, { shoulder: true });
  metrics.coop.handB.atB = summary(bOwn);
  // In der Schulterkamera von B steht ihre Figur vor der Biegung (die Kamera kann an der Südwand nicht zur Seite ausweichen):
  // gemessen wird die Ich-Sicht, das Schulterbild ist Sichtbeleg.
  t.check('B sieht im eigenen Bild (Ich-Sicht) die Biegung hell', bOwn.bend >= duo0.bend * 2, `Ich ${r1(bOwn.bend)}, Schulter ${bOwn.sBend == null ? 'von der Figur verdeckt' : r1(bOwn.sBend)}`);

  // B setzt ihre Laterne an die Decke über ihrer Gangseite
  const CEILB = { hit: [20, 16, 12], cell: [20, 15, 12] };
  const bItems = await dbg(B, (d) => d.items()['block.lantern']);
  await camera(B, 'first');
  await face(B, YAW.east, Math.atan2(16 - 14.62, 20.5 - T2B[0]));
  const aimBB = await dbg(B, (d) => d.target());
  const boxB = await B.page.locator(`${WIN} .glim-play canvas`).boundingBox();
  await B.page.mouse.click(boxB.x + boxB.width / 2, boxB.y + boxB.height / 2, { button: 'right' });
  const setA = await until(A, (d, c) => d.block(...c) === 'block.lantern', CEILB.cell);
  const setB = await until(B, (d, c) => d.block(...c) === 'block.lantern' && !d.pending(), CEILB.cell);
  t.check('B setzt ihre Laterne per Rechtsklick an die Decke, beide sehen sie, B hat eine weniger', aimBB?.adjacent?.join() === CEILB.cell.join() && !!setA && !!setB && (await dbg(B, (d) => d.items()['block.lantern'])) === bItems - 1);
  await B.page.keyboard.press('Digit1');
  await until(A, (d) => d.held()[d.otherId] === 'block.plank');
  const gA = await bendField(A);
  const gB = await bendField(B);
  t.check('Lichtfeld an der Biegung auf beiden Geräten gleich und > 0', gA.boden.local > 0 && JSON.stringify(gA) === JSON.stringify(gB), JSON.stringify(gA));
  await sleep(300);
  const duoSetA = await atT2(A);
  const duoSetB = await atT2(B, { shoulder: true, sfile: '7-zweit-gesetzt-b-schulter.jpg' });
  metrics.coop.placedB = { field: gA, atA: summary(duoSetA), atB: summary(duoSetB) };
  t.check('gesetzte Laterne von B leuchtet im Bild von A (≥ 1,5-fach, keine Hand-Laterne)', duoSetA.bend >= duo0.bend * 1.5 && !duoSetA.lights.some((l) => l.radius === 14), `${r1(duo0.bend)} → ${r1(duoSetA.bend)}`);
  t.check('… und im Bild von B (Ich-Sicht)', duoSetB.bend >= duo0.bend * 1.5, `Ich ${r1(duoSetB.bend)}, Schulter ${duoSetB.sBend == null ? 'von der Figur verdeckt' : r1(duoSetB.sBend)}`);
  // Fingerabdruck: bestätigter Stand auf beiden Geräten (gleiche Revision, gleicher Hash)
  const fp = (p) => p.page.evaluate(async () => {
    const { hashState } = await import(new URL('assets/js/os/store/apps/glimmer/state.js', document.baseURI).href);
    const d = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.play.debug;
    const s = d.sim.readState();
    return { rev: s.rev, hash: await hashState(s) };
  });
  let fpA = null;
  let fpB = null;
  for (let i = 0; i < 20; i++) {
    fpA = await fp(A);
    fpB = await fp(B);
    if (fpA.rev === fpB.rev && fpA.hash === fpB.hash) break;
    await sleep(150);
  }
  metrics.coop.fingerprint = { a: fpA, b: fpB };
  t.check('beide Stände haben denselben Fingerabdruck (Revision und Hash des bestätigten Stands)', fpA.rev === fpB.rev && fpA.hash === fpB.hash, `Rev ${fpA.rev}, ${fpA.hash.slice(0, 16)}…`);
  keep(A); keep(B);
} catch (err) {
  t.check(`Lauf ohne Abbruch: ${String(err?.message || err).split('\n')[0]}`, false, (err?.stack || '').split('\n').slice(1, 3).join(' | '));
  await shot(A, 'abbruch-A.jpg');
  await shot(B, 'abbruch-B.jpg');
} finally {
  keep(A); keep(B);
  await A.close();
  await B.close();
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/1i-licht.mjs\nArbeitskopie: ${WHERE}\nNode ${process.version}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
