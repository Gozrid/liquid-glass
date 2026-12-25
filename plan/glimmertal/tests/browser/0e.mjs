// 0E · Zusammenspiel im lokalen Store — zwei Profile mit eigenem Speicher, beide gehen den Weg einer Spielerin:
//   GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs
// App Store → Spiele → Glimmertal → „Laden“ → „Öffnen“, dann Einladung und Antwort über die Lobby.
// Teile: Store und Start · Verbinden · Zu zweit bauen · Hof begehen · Trennen und wieder beitreten · Rollen tauschen ·
// Hof im Baumeister ändern und zu zweit betreten.
// Jeder Teil schreibt seine Ergebnisse ins Protokoll des Laufs. Der Offline-Start mit Worker ist eine eigene Prüfung
// (0e-offline.mjs), weil sie ihren Server beendet.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, openProfile, desktop, storeInstall, closeApp, runDir, tally, sleep, catalogEntry } from '../lib.mjs';

await assertServer();
const run = runDir('0e');
const t = tally();
const metrics = { base: BASE, when: new Date().toISOString() };
const WIN = '.win[data-app="glimmer"]';
const P1 = [-2, 20, -4];           // freie Zelle auf dem Hofweg, von beiden Startplätzen aus erreichbar

// ---------- Hilfen ----------
const state = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim`)?.dataset.state || null, WIN);
const stateIs = (p, want, timeout = 20000) => p.page.waitForFunction(([w, s]) => s.includes(document.querySelector(`${w} .glim`)?.dataset.state), [WIN, [].concat(want)], { timeout }).then(() => true, () => false);
/** fn(debug, arg) in der Seite; debug = Prüfhaken der laufenden Partie. null, wenn keine Partie läuft. */
const dbg = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const d = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.play?.debug;
  return d ? new Function('d', 'arg', `return (${src})(d, arg)`)(d, a) : null;
}, [fn.toString(), arg]);
/** fn(session, arg) in der Seite. */
const ses = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const s = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session;
  return s ? new Function('s', 'arg', `return (${src})(s, arg)`)(s, a) : null;
}, [fn.toString(), arg]);
async function until(p, fn, arg, timeout = 8000) {
  const end = Date.now() + timeout;
  for (;;) {
    const v = await dbg(p, fn, arg).catch(() => null);
    if (v || Date.now() > end) return v;
    await sleep(50);
  }
}
const frames = (p, n = 3) => p.page.evaluate((k) => new Promise((r) => { const step = () => (k-- > 0 ? requestAnimationFrame(step) : r()); step(); }), n);
const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const btn = (a) => `${WIN} .glim-lobby button[data-act="${a}"]`;
const way = (w) => `${WIN} [data-way="${w}"]`;
/** Startmenü: neue Welt mit Namen anlegen, weiter zur Lobby. */
async function newWorld(p, name) {
  await p.page.click(way('open'));
  await p.page.fill(`${WIN} [data-field="world-name"]`, name);
  await p.page.click(`${WIN} [data-act="create"]`);
}
const panelBtn = (a) => `${WIN} .glim-panel button[data-act="${a}"]`;
async function code(p, f) {
  await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area(f), { timeout: 20000 });
  return p.page.inputValue(area(f));
}
/** Codes über die Lobby tauschen, bis beide spielen. → Dauer in ms ab dem Einfügen der Einladung */
async function connect(host, guest) {
  const invite = await code(host, 'invite');
  const t0 = Date.now();
  await guest.page.fill(area('invite'), invite);
  await guest.page.click(btn('join'));
  const answer = await code(guest, 'answer');
  await host.page.fill(area('answer'), answer);
  await host.page.click(btn('connect'));
  const ok = (await Promise.all([stateIs(host, 'playing'), stateIs(guest, 'playing')])).every(Boolean);
  return { ok, ms: Date.now() - t0, invite: invite.length, answer: answer.length };
}
const head = (p) => ses(p, (s) => s.net?.head || null);
const sameHead = (a, b) => !!a && !!b && a.worldId === b.worldId && a.rev === b.rev && a.hash === b.hash;
const near = (a, b, eps) => !!a && !!b && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= eps;
const loaded = (p) => until(p, (d) => { const s = d.stats(); return s.queued === 0 && s.pendingJobs === 0 && s.chunks > 100 ? s : null; }, null, 20000);
const planks = (p) => dbg(p, (d) => d.items()['block.plank'] || 0);
const hudStatus = (p) => p.page.evaluate((w) => { const el = document.querySelector(`${w} .glim-hud-status.is-on`); return el ? el.textContent : ''; }, WIN);
async function hold(p, key, ms) {
  await p.page.keyboard.down(key);
  await sleep(ms);
  await p.page.keyboard.up(key);
}
const shot = (p, name) => p.shot(path.join(run.dir, name));
// ---------- Baumeister ----------
const ED = `${WIN} .glim-play[data-view="builder"]`;
/** fn(debug, arg) in der Seite; debug = Prüfhaken des offenen Baumeisters. null, wenn keiner offen ist. */
const ed = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const d = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.editor?.debug;
  return d ? new Function('d', 'arg', `return (${src})(d, arg)`)(d, a) : null;
}, [fn.toString(), arg]);
const edReady = (p) => p.page.waitForSelector(`${ED}[data-state="ready"]`, { timeout: 20000 }).then(() => true, () => false);
const edState = (p) => p.page.evaluate((sel) => { const e = document.querySelector(`${sel} .glim-ed-state`); return e ? { state: e.dataset.state, text: e.textContent } : null; }, ED);
/** In der Bauart von schräg oben auf die Mitte einer Weltzelle zielen. → Ziel des Editors */
async function edAim(p, cell, off = [0.3, 4, 2.5]) {
  await ed(p, (d, [c, o]) => {
    const pose = d.pose();
    const eyeUp = pose.eye[1] - pose.pos[1];
    const eye = [c[0] + 0.5 + o[0], c[1] + 0.5 + o[1], c[2] + 0.5 + o[2]];
    const v = [c[0] + 0.5 - eye[0], c[1] + 0.5 - eye[1], c[2] + 0.5 - eye[2]];
    d.setPose({ pos: [eye[0], eye[1] - eyeUp, eye[2]], yaw: Math.atan2(-v[0], -v[2]), pitch: Math.asin(v[1] / Math.hypot(v[0], v[1], v[2])) });
  }, [cell, off]);
  await frames(p, 3);
  return ed(p, (d) => d.target());
}

let A = await openProfile('0e-a', { fresh: true, tag: 'A: ' });
let B = await openProfile('0e-b', { fresh: true, tag: 'B: ' });
const logs = [];
const keep = (p) => { logs.push(...p.logs); p.logs.length = 0; };

try {
  // ====================================================================
  // 1 · Store und Start
  // ====================================================================
  await Promise.all([desktop(A.page), desktop(B.page)]);
  const freshA = await storeInstall(A.page);
  const freshB = await storeInstall(B.page);
  t.check('A und B: Glimmertal im frischen Profil aus dem Store geladen und geöffnet', freshA && freshB);
  t.check('beide: Startmenü offen', (await state(A)) === 'menu' && (await state(B)) === 'menu');
  const menu = await A.page.evaluate((w) => Object.fromEntries([...document.querySelectorAll(`${w} [data-way]`)].map((b) => [b.dataset.way, !b.disabled])), WIN);
  t.check('Startmenü bietet „Neue Welt“, „Beitreten“ und „Baumeister“ an', menu.open === true && menu.join === true && menu.build === true, JSON.stringify(menu));
  const version = await ses(A, (s) => s.versions.app);
  const entry = await catalogEntry();
  t.check('App-Fassung der Sitzung entspricht dem Katalog', !!version && version === entry.version, version);
  await shot(A, '1-startmenue.png');

  // ====================================================================
  // 2 · Verbinden: A öffnet, B tritt ohne eigenen Spielstand bei
  // ====================================================================
  await newWorld(A, 'Probehof');
  await B.page.click(way('join'));
  t.check('A und B: Lobby offen', await stateIs(A, 'lobby') && await stateIs(B, 'lobby'));
  const first = await connect(A, B);
  metrics.firstConnect = first;
  t.check('Codes getauscht, beide spielen', first.ok, `${first.ms} ms ab Einfügen der Einladung, Codes ${first.invite} und ${first.answer} Zeichen`);
  const [hA, hB] = [await head(A), await head(B)];
  t.check('gleicher Stand nach dem Abgleich (Welt, Revision, Fingerabdruck)', sameHead(hA, hB), JSON.stringify(hA));
  const who = { a: await dbg(A, (d) => ({ role: d.role, me: d.actorId, other: d.otherId })), b: await dbg(B, (d) => ({ role: d.role, me: d.actorId, other: d.otherId })) };
  t.check('Rollen: A ist Gastgeberin, B Gast, jede hat ihre eigene Figur', who.a.role === 'host' && who.b.role === 'guest' && who.a.me === who.b.other && who.a.other === who.b.me && who.a.me !== who.b.me, JSON.stringify(who));
  const tLoad = Date.now();
  const [sA, sB] = [await loaded(A), await loaded(B)];
  metrics.loadMs = Date.now() - tLoad;
  metrics.statsA = sA;
  t.check('A: Welt aufgebaut, Flächen rechnet der Worker', !!sA && sA.mode === 'worker' && sA.triangles > 1000, sA ? `${sA.chunks} Teilstücke, ${sA.triangles} Dreiecke, ${sA.mode}` : 'nicht fertig');
  t.check('B: Welt aufgebaut, Flächen rechnet der Worker', !!sB && sB.mode === 'worker' && sB.triangles > 1000, sB ? `${sB.chunks} Teilstücke, ${sB.triangles} Dreiecke, ${sB.mode}` : 'nicht fertig');
  const probe = (d) => [d.block(-2, 19, -5), d.block(-2, 20, -6), d.block(-3, 19, -3), d.block(-6, 20, -12)];
  const [wA, wB] = [await dbg(A, probe), await dbg(B, probe)];
  t.check('beide sehen denselben Hof (Weg, Türöffnung, Wiese, Hausecke)', wA.join() === 'block.stone,block.air,block.grass,block.stone' && wA.join() === wB.join(), wA.join());
  const start = { a: await dbg(A, (d) => d.me().pos), b: await dbg(B, (d) => d.me().pos) };
  t.check('Figuren stehen an spawn.1 und spawn.2', near(start.a, [-2.5, 20, -2.5], 0.01) && near(start.b, [-0.5, 20, -2.5], 0.2), JSON.stringify(start));
  await frames(A, 5);
  await shot(A, '2-hof-gastgeberin.png');
  await shot(B, '2-hof-gast.png');

  // ====================================================================
  // 3 · Zu zweit bauen
  // ====================================================================
  // 3a · A zielt auf den Boden vor sich und setzt eine Planke (Bedienweg: Zielen + Aktion). Der Blick geht nach Südwesten
  // auf die Wiese: Im Nordwesten steht seit Hof Fassung 2 die Versandkiste.
  await dbg(A, (d) => d.look(2.6, -0.7));
  await frames(A, 4);
  const aim = await dbg(A, (d) => d.target());
  t.check('A: Blick auf den Boden trifft einen Block, die Zelle darüber ist frei', !!aim && aim.canPlace && aim.adjacent[1] === aim.hit[1] + 1, JSON.stringify(aim));
  const before = { a: await planks(A), b: await planks(B) };
  await dbg(A, (d) => d.act('place'));
  const setA = await until(A, (d, pos) => d.block(...pos) === 'block.plank', aim.adjacent);
  const seenB = await until(B, (d, pos) => d.block(...pos) === 'block.plank', aim.adjacent);
  t.check('A setzt eine Planke, sie steht bei A', !!setA, aim.adjacent.join());
  t.check('B sieht die Planke an derselben Stelle', !!seenB);
  t.check('A hat eine Planke weniger, B unverändert', (await planks(A)) === before.a - 1 && (await planks(B)) === before.b, `${await planks(A)} / ${await planks(B)}`);
  const hudCount = await A.page.evaluate((w) => document.querySelector(`${w} .glim-hud-slot.is-active .glim-hud-count`)?.textContent, WIN);
  t.check('A: Schnellleiste zeigt den neuen Bestand', hudCount === String(before.a - 1), hudCount);
  await frames(A, 4);                                              // die Anzeige folgt im nächsten Bild
  const cross = await A.page.evaluate((w) => { const c = document.querySelector(`${w} .glim-hud-cross`); return { mode: c?.dataset.mode, cell: c?.dataset.cell, text: document.querySelector(`${w} .glim-hud-aim`)?.textContent || '' }; }, WIN);
  const next = await dbg(A, (d) => d.target());
  t.check('A: Zielanzeige bleibt auf „Setzen“ und rahmt die nächste freie Zelle an der neuen Planke', cross.mode === 'place' && /^Setzen/.test(cross.text)
    && next.blockId === 'block.plank' && cross.cell === next.adjacent.join(','), `${cross.text} @ ${cross.cell}`);
  await shot(A, '3-planke-gesetzt-A.png');
  await shot(B, '3-planke-gesehen-B.png');

  // 3b · B baut sie ab und erhält sie
  await dbg(B, (d, pos) => d.request('block.remove', { pos }), aim.adjacent);
  const goneB = await until(B, (d, pos) => d.block(...pos) === 'block.air' && !d.pending(), aim.adjacent);
  const goneA = await until(A, (d, pos) => d.block(...pos) === 'block.air', aim.adjacent);
  t.check('B baut die Planke ab, bei beiden ist die Zelle wieder frei', !!goneB && !!goneA);
  t.check('B hat die Planke erhalten', (await planks(B)) === before.b + 1, `${await planks(B)}`);

  // 3c · beide setzen gleichzeitig auf dieselbe Zelle
  const sum0 = (await planks(A)) + (await planks(B));
  const free = (await dbg(A, (d, pos) => d.block(...pos), P1)) === 'block.air';
  await Promise.all([
    dbg(A, (d, pos) => d.request('block.set', { pos, blockId: 'block.plank' }), P1),
    dbg(B, (d, pos) => d.request('block.set', { pos, blockId: 'block.plank' }), P1),
  ]);
  await until(B, (d) => !d.pending() && d.lastResult()?.actionId >= 2);
  await until(A, (d, pos) => d.block(...pos) === 'block.plank', P1);
  await until(B, (d, pos) => d.block(...pos) === 'block.plank', P1);
  const rA = await dbg(A, (d) => d.lastResult());
  const rB = await dbg(B, (d) => d.lastResult());
  t.check('gleichzeitig auf dieselbe freie Zelle: genau eine Aktion gilt', free && rA.accepted !== rB.accepted, `A ${JSON.stringify(rA)} · B ${JSON.stringify(rB)}`);
  t.check('die andere wird mit „occupied“ abgelehnt', (rA.accepted ? rB : rA).reason === 'occupied');
  t.check('genau eine Planke verbraucht, beide sehen denselben Block', (await planks(A)) + (await planks(B)) === sum0 - 1
    && (await dbg(A, (d, pos) => d.block(...pos), P1)) === 'block.plank' && (await dbg(B, (d, pos) => d.block(...pos), P1)) === 'block.plank');
  const loser = rA.accepted ? B : A;
  const said = await hudStatus(loser);
  t.check('die Abgelehnte liest eine verständliche Meldung', /schon etwas/i.test(said), said);
  await sleep(200);
  const [revA, revB] = [await dbg(A, (d) => d.rev()), await dbg(B, (d) => d.rev())];
  t.check('beide stehen auf derselben Revision', revA === revB && revA >= 4, `${revA} / ${revB}`);

  // 3d · außer Reichweite
  await dbg(B, (d) => d.request('block.set', { pos: [-30, 30, -30], blockId: 'block.plank' }));
  const far = await until(B, (d) => (d.lastResult()?.reason === 'out_of_reach' ? d.lastResult() : null));
  t.check('B: Setzen außer Reichweite wird abgelehnt und gemeldet', !!far && /weit/i.test(await hudStatus(B)), await hudStatus(B));

  // 3e · an einer Teilstückgrenze: A setzt links der Grenze x = 0, B rechts davon (Teilstücke [-1,1,-1] und [0,1,-1])
  const EDGE = { a: [-1, 20, -1], b: [0, 20, -1], left: [-1, 1, -1], right: [0, 1, -1] };
  const meshAt = (p) => dbg(p, (d, e) => {
    const m = (c) => { const x = d.stage.renderer.meshOf(c); return x ? { job: x.jobId, faces: x.faces.total } : null; };
    return { left: m(e.left), right: m(e.right) };
  }, EDGE);
  const meshWhen = async (p, left, right) => {
    const end = Date.now() + 5000;
    for (;;) {
      const m = await meshAt(p);
      if ((m?.left?.faces === left && m?.right?.faces === right) || Date.now() > end) return m;
      await sleep(50);
    }
  };
  const both = (m, left, right) => m.a?.left?.faces === left && m.b?.left?.faces === left && m.a?.right?.faces === right && m.b?.right?.faces === right;
  const told = (m) => `A ${m.a?.left?.faces}/${m.a?.right?.faces}, B ${m.b?.left?.faces}/${m.b?.right?.faces}`;
  const ground = await dbg(A, (d, e) => [d.block(...e.a), d.block(...e.b), d.block(e.a[0], 19, e.a[2]), d.block(e.b[0], 19, e.b[2])], EDGE);
  const m0 = { a: await meshAt(A), b: await meshAt(B) };
  const [L, R] = [m0.a?.left?.faces, m0.a?.right?.faces];
  t.check('Teilstückgrenze: beide Zellen frei auf festem Boden, beide Fenster zeigen dieselben Netze', ground.join() === 'block.air,block.air,block.grass,block.grass' && L > 0 && R > 0 && both(m0, L, R), `Flächen links/rechts: ${told(m0)}`);
  await dbg(A, (d, e) => d.request('block.set', { pos: e.a, blockId: 'block.plank' }), EDGE);
  const m1 = { a: await meshWhen(A, L + 4, R), b: await meshWhen(B, L + 4, R) };
  t.check('A setzt links der Grenze: in beiden Fenstern fünf neue Flächen, die Bodenfläche darunter entfällt', both(m1, L + 4, R), told(m1));
  await dbg(B, (d, e) => d.request('block.set', { pos: e.b, blockId: 'block.plank' }), EDGE);
  const m2 = { a: await meshWhen(A, L + 3, R + 3), b: await meshWhen(B, L + 3, R + 3) };
  t.check('B setzt rechts der Grenze: die gemeinsame Fläche fehlt in beiden Fenstern in beiden Teilstücken', both(m2, L + 3, R + 3), told(m2));
  t.check('das Nachbarteilstück links wurde dafür in beiden Fenstern neu gerechnet', m2.a?.left?.job !== m1.a?.left?.job && m2.b?.left?.job !== m1.b?.left?.job);
  await dbg(A, (d) => d.look(Math.atan2(-2, -2), -0.37));        // beide blicken auf die zwei Planken
  await dbg(B, (d) => d.look(Math.atan2(-0.5, -2), -0.49));
  await frames(A, 5);
  await frames(B, 5);
  await shot(A, '3-teilstueckgrenze-A.png');
  await shot(B, '3-teilstueckgrenze-B.png');
  await dbg(B, (d) => d.look(0, 0));

  // ====================================================================
  // 4 · Hof begehen: Tastatur, Kollision, Sprung
  // ====================================================================
  await dbg(A, (d) => d.look(0, 0));
  const z0 = (await dbg(A, (d) => d.me().pos))[2];
  await hold(A, 'KeyW', 2200);
  await sleep(250);
  const wall = await dbg(A, (d) => d.me());
  t.check('A läuft mit W auf das Haus zu', wall.pos[2] < z0 - 1.5, `z ${z0} → ${wall.pos[2].toFixed(3)}`);
  t.check('A bleibt vor der Hauswand stehen (Körper liegt an der Fläche an)', Math.abs(wall.pos[2] - (-5 + 0.3)) < 0.01 && wall.pos[1] === 20, JSON.stringify(wall.pos));
  await sleep(300);
  const seen = await dbg(B, (d) => d.other());
  t.check('B sieht A an derselben Stelle', near(seen?.pos, wall.pos, 0.05), JSON.stringify(seen?.pos));
  const still = await dbg(A, (d) => d.me().pos);
  t.check('ohne Eingabe steht A still', near(still, wall.pos, 1e-9));

  const bx0 = (await dbg(B, (d) => d.me().pos))[0];
  await hold(B, 'KeyD', 500);
  await sleep(350);
  const bNow = await dbg(B, (d) => d.me().pos);
  const bAtA = await dbg(A, (d) => d.other().pos);
  t.check('B läuft mit D nach rechts, die Gastgeberin rechnet die Bewegung', bNow[0] > bx0 + 1 && near(bNow, bAtA, 0.05), `x ${bx0.toFixed(2)} → ${bNow[0].toFixed(2)}, bei A ${bAtA[0].toFixed(2)}`);

  await dbg(A, (d) => d.look(Math.PI, 0));                       // weg vom Haus
  await A.page.keyboard.down('Space');
  let top = 0;
  for (let i = 0; i < 14; i++) { top = Math.max(top, (await dbg(A, (d) => d.me().pos))[1]); await sleep(40); }
  await A.page.keyboard.up('Space');
  await sleep(700);
  const land = await dbg(A, (d) => d.me().pos);
  t.check('A springt mit der Leertaste und landet wieder auf dem Boden', top > 20.6 && land[1] === 20, `höchster Punkt ${top.toFixed(2)}, danach y ${land[1]}`);

  // Blick durch die eigene Figur hindurch zählt nicht: A steht an der Wand und will in die eigene Zelle setzen
  const own = land.map(Math.floor);
  await dbg(A, (d, pos) => d.request('block.set', { pos, blockId: 'block.plank' }), own);
  const blocked = await until(A, (d) => (d.lastResult()?.reason === 'blocked_by_actor' ? d.lastResult() : null));
  t.check('A kann keinen Block in die eigene Figur setzen', !!blocked, JSON.stringify(await dbg(A, (d) => d.lastResult())));
  await A.page.keyboard.press('KeyV');
  await frames(A, 3);
  const camMode = await dbg(A, (d) => d.stage.camera.mode);
  t.check('V wechselt in die Ich-Sicht', camMode === 'first', camMode);
  await shot(A, '4-ich-sicht-A.png');
  await A.page.keyboard.press('KeyV');
  await A.page.keyboard.press('Digit2');
  const slot2 = await A.page.evaluate((w) => document.querySelector(`${w} .glim-hud-slot.is-active`)?.dataset.block, WIN);
  t.check('Taste 2 wählt den Stein in der Schnellleiste', slot2 === 'block.stone', slot2);
  await A.page.keyboard.press('Digit1');

  // ====================================================================
  // 5 · Trennen und wieder beitreten
  // ====================================================================
  const bActor = who.b.me;
  const bItems = await dbg(B, (d) => d.items());
  await A.page.evaluate(() => { window.__play = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.play; });
  const tCut = Date.now();
  await closeApp(B.page);
  const paused = await stateIs(A, 'paused', 15000);
  metrics.lossDetectMs = Date.now() - tCut;
  t.check('B schließt das Fenster: A hält an', paused, `${metrics.lossDetectMs} ms`);
  const tick1 = await dbg(A, (d) => d.tick());
  await sleep(600);
  const tick2 = await dbg(A, (d) => d.tick());
  t.check('A: die Uhr steht während der Pause', tick1 === tick2 && (await dbg(A, (d) => d.running())) === false, `Schritt ${tick1}`);
  const pauseText = await A.page.evaluate((w) => document.querySelector(`${w} .glim-panel`)?.textContent || '', WIN);
  t.check('A liest, dass die andere gegangen ist, und kann neu einladen', /hat das Spiel verlassen/.test(pauseText) && /Neue Einladung/.test(pauseText), pauseText.slice(0, 90));
  await shot(A, '5-pause-A.png');
  await A.page.click(panelBtn('again'));
  await storeInstall(B.page);
  await B.page.click(way('join'));
  const again = await connect(A, B);
  metrics.rejoin = again;
  t.check('neue Einladung, B tritt mit frischer Sitzung wieder bei', again.ok, `${again.ms} ms`);
  t.check('A behält ihre laufende Partie', await A.page.evaluate(() => window.__play === document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.play));
  t.check('gleicher Stand nach dem Wiederbeitritt', sameHead(await head(A), await head(B)));
  await loaded(B);
  const back = await dbg(B, (d, pos) => ({ actor: d.actorId, items: d.items(), p1: d.block(...pos), me: d.me().pos }), P1);
  t.check('B spielt wieder dieselbe Figur mit demselben Material', back.actor === bActor && JSON.stringify(back.items) === JSON.stringify(bItems), JSON.stringify(back.items));
  t.check('B sieht die gebaute Planke und steht dort, wo die Figur zuletzt stand', back.p1 === 'block.plank' && near(back.me, bNow, 0.05), JSON.stringify(back.me));
  await dbg(B, (d) => d.request('block.set', { pos: [-1, 20, -4], blockId: 'block.stone' }));
  const after = await until(A, (d) => d.block(-1, 20, -4) === 'block.stone');
  t.check('nach dem Wiederbeitritt wirkt Bauen wieder auf beiden Seiten', !!after);
  // A hat ihre Partie behalten, B eine neue: Bs Bewegungszähler beginnt vorn und muss bei A trotzdem sofort gelten.
  await dbg(B, (d) => d.look(0, 0));
  const bx1 = (await dbg(A, (d) => d.other().pos))[0];
  await hold(B, 'KeyA', 500);
  await sleep(350);
  const bBack = await dbg(A, (d) => d.other().pos);
  t.check('nach dem Wiederbeitritt läuft B sofort wieder, die Gastgeberin rechnet die Bewegung', bBack[0] < bx1 - 1 && near(bBack, await dbg(B, (d) => d.me().pos), 0.05), `x ${bx1.toFixed(2)} → ${bBack[0].toFixed(2)}`);

  // Verbindung reißt, beide Fenster bleiben offen
  await ses(B, (s) => { s.net.peer.close(); });
  const bothPaused = await stateIs(A, 'paused', 15000) && await stateIs(B, 'paused', 15000);
  t.check('Verbindung getrennt: beide halten an', bothPaused);
  await A.page.click(panelBtn('again'));
  await B.page.click(panelBtn('again'));
  const third = await connect(A, B);
  t.check('beide verbinden sich neu und spielen weiter', third.ok && sameHead(await head(A), await head(B)), `${third.ms} ms`);
  await loaded(B);
  const keptBlocks = await dbg(B, (d, pos) => [d.block(...pos), d.block(-1, 20, -4)], P1);
  t.check('B hat danach alle Blöcke der Welt', keptBlocks.join() === 'block.plank,block.stone', keptBlocks.join());
  keep(A); keep(B);

  // ====================================================================
  // 6 · Rollen tauschen: B öffnet eine neue Welt, A tritt bei
  // ====================================================================
  await A.page.keyboard.press('Escape');
  await A.page.waitForSelector(panelBtn('menu'), { timeout: 5000 });
  await A.page.click(panelBtn('menu'));
  t.check('A: Esc öffnet das Menü, „Zum Startmenü“ beendet die Partie', await stateIs(A, 'menu'));
  await stateIs(B, 'paused', 15000);
  await B.page.click(panelBtn('menu'));
  t.check('B: zurück im Startmenü', await stateIs(B, 'menu'));
  await newWorld(B, 'Zweiter Hof');
  await A.page.click(way('join'));
  const swap = await connect(B, A);
  metrics.swap = swap;
  const roles = { a: await dbg(A, (d) => d.role), b: await dbg(B, (d) => d.role) };
  t.check('Rollen getauscht: B ist Gastgeberin, A Gast', swap.ok && roles.b === 'host' && roles.a === 'guest', `${swap.ms} ms`);
  t.check('neue Welt: gleicher Stand, die Planke der alten Welt gibt es nicht', sameHead(await head(A), await head(B)) && (await dbg(A, (d, pos) => d.block(...pos), P1)) === 'block.air');
  await loaded(A);
  await dbg(A, (d, pos) => d.request('block.set', { pos, blockId: 'block.grass' }), P1);
  const swapSeen = await until(B, (d, pos) => d.block(...pos) === 'block.grass', P1);
  t.check('A baut als Gast, die neue Gastgeberin B sieht es', !!swapSeen);
  await dbg(B, (d, pos) => d.request('block.remove', { pos }), P1);
  const swapGone = await until(A, (d, pos) => d.block(...pos) === 'block.air', P1);
  t.check('B baut den Block als Gastgeberin ab, A sieht die freie Zelle und B erhält das Gras', !!swapGone && (await dbg(B, (d) => d.items()['block.grass'])) === 13);
  await dbg(A, (d) => d.look(0, 0));
  const ax0 = (await dbg(A, (d) => d.me().pos))[0];
  await hold(A, 'KeyD', 500);
  await sleep(350);
  const aNow = await dbg(A, (d) => d.me().pos);
  const aAtB = await dbg(B, (d) => d.other().pos);
  t.check('A läuft als Gast, B rechnet und sieht die Bewegung', aNow[0] > ax0 + 1 && near(aNow, aAtB, 0.05), `x ${ax0.toFixed(2)} → ${aNow[0].toFixed(2)}, bei B ${aAtB[0].toFixed(2)}`);
  const bz0 = (await dbg(B, (d) => d.me().pos))[2];
  await dbg(B, (d) => d.look(0, 0));
  await hold(B, 'KeyS', 400);
  await sleep(300);
  const bEnd = await dbg(B, (d) => d.me().pos);
  t.check('B läuft als Gastgeberin, A sieht die Bewegung', bEnd[2] > bz0 + 0.8 && near(bEnd, await dbg(A, (d) => d.other().pos), 0.05), `z ${bz0.toFixed(2)} → ${bEnd[2].toFixed(2)}`);
  await frames(B, 4);
  await shot(B, '6-rollentausch-B.png');
  keep(A); keep(B);

  // ====================================================================
  // 7 · Hof im Baumeister ändern, sichern, neu öffnen und zu zweit betreten
  // ====================================================================
  await A.page.keyboard.press('Escape');
  await A.page.waitForSelector(panelBtn('menu'), { timeout: 5000 });
  await A.page.click(panelBtn('menu'));
  await stateIs(B, 'paused', 15000);
  await B.page.click(panelBtn('menu'));
  t.check('beide zurück im Startmenü', await stateIs(A, 'menu') && await stateIs(B, 'menu'));

  await A.page.click(way('build'));

  await A.page.click('.glim-panel [data-act="weidenhang"]');
  t.check('A: „Baumeister“ öffnet den Editor mit dem Hof Weidenhang', await stateIs(A, 'builder') && await edReady(A));
  const origin = await ed(A, (d) => d.origin);
  const W = (local) => [origin[0] + local[0], origin[1] + local[1], origin[2] + local[2]];
  const FROM = [14, 0, 12];                      // Wegstück des Hofwegs (lokal)
  const TO = [15, 0, 12];                        // eine Zelle weiter östlich
  const cells = (p) => ed(p, (d, [a, b]) => ({ from: d.cell(...a), to: d.cell(...b), dirty: d.dirty() }), [FROM, TO]);
  const start7 = { ...(await cells(A)), world: await ed(A, (d, [a, b]) => [d.block(...a), d.block(...b)], [W(FROM), W(TO)]), pill: await edState(A) };
  t.check('Ausgangslage: mitgelieferter Hof, Weg bei [14,0,12], daneben Wiese, nichts geändert', start7.from === 'block.stone' && start7.to === null && !start7.dirty
    && start7.world.join() === 'block.stone,block.grass' && start7.pill.state === 'clean', JSON.stringify(start7));

  // Hofweg um einen Block versetzen: Wegstück abbauen, Wiese daneben abbauen, Stein in die Lücke setzen
  let tg = await edAim(A, W(FROM));
  const step1 = tg?.hit?.join() === W(FROM).join() && await ed(A, (d) => d.act('break'));
  tg = await edAim(A, W(TO));
  const step2 = tg?.hit?.join() === W(TO).join() && await ed(A, (d) => d.act('break'));
  const below = [W(TO)[0], W(TO)[1] - 1, W(TO)[2]];
  await ed(A, (d) => d.pick('block.stone'));
  tg = await edAim(A, below, [0.1, 4, 0.3]);
  const step3 = tg?.hit?.join() === below.join() && tg?.adjacent?.join() === W(TO).join() && await ed(A, (d) => d.act('place'));
  const moved = await cells(A);
  t.check('A versetzt den Hofweg über Zielen, Abbauen und Setzen', !!step1 && !!step2 && !!step3 && moved.from === null && moved.to === 'block.stone' && moved.dirty, JSON.stringify(moved));
  t.check('Anzeige „geändert“', (await edState(A)).text === 'geändert');
  await A.page.click(`${ED} [data-act="undo"]`);
  await frames(A, 2);
  const undone = await cells(A);
  t.check('Zurücknehmen über die Leiste: der Stein ist wieder weg', undone.to === 'block.air', JSON.stringify(undone));
  await A.page.keyboard.press('Control+Shift+KeyZ');
  await frames(A, 2);
  const redone = await cells(A);
  t.check('Wiederholen über die Tastatur: der Weg liegt wieder an der neuen Stelle', redone.from === null && redone.to === 'block.stone', JSON.stringify(redone));
  await frames(A, 3);
  await shot(A, '7-baumeister-weg-versetzt.png');
  await A.page.click(`${ED} [data-act="save"]`);
  const savedPill = await A.page.waitForSelector(`${ED} .glim-ed-state[data-state="saved"]`, { timeout: 10000 }).then(() => true, () => false);
  t.check('„Sichern“ meldet „Gesichert“', savedPill && (await edState(A)).text === 'Gesichert');
  await A.page.click(`${ED} [data-act="back"]`);
  const leftEditor = await stateIs(A, 'menu');
  // Seit 3UI zeigt das Startmenü sein eigenes Talbild (.glim-valley). Als Rest zählen nur Flächen von Editor und Partie.
  const residue =await A.page.evaluate((w) => ({ play: document.querySelectorAll(`${w} .glim-play`).length, canvas: document.querySelectorAll(`${w} canvas:not(.glim-valley)`).length, editor: !!document.querySelector(`${w} .glim`)._glimmer.session.editor }), WIN);
  t.check('„Menü“ führt ohne Nachfrage zurück, der Editor ist abgeräumt', leftEditor && residue.play === 0 && residue.canvas === 0 && !residue.editor, JSON.stringify(residue));

  // Browser von A wirklich schließen und das Profil neu öffnen
  keep(A);
  await A.close();
  A = await openProfile('0e-a', { tag: 'A: ' });
  await desktop(A.page);
  const reopened = await storeInstall(A.page);
  await A.page.click(way('build'));
  await A.page.click('.glim-panel [data-act="weidenhang"]');
  const againReady = await stateIs(A, 'builder') && await edReady(A);
  const kept = { ...(await cells(A)), pill: await edState(A), world: await ed(A, (d, [a, b]) => [d.block(...a), d.block(...b)], [W(FROM), W(TO)]) };
  t.check('nach Neustart des Browsers: der Editor lädt den gesicherten Entwurf, der Weg liegt an der neuen Stelle', reopened === false && againReady
    && kept.from === null && kept.to === 'block.stone' && !kept.dirty && kept.pill.state === 'saved' && kept.world.join() === 'block.grass,block.stone', JSON.stringify(kept));

  // Testwelt aus dem Entwurf: A lädt ein, B tritt mit eigenem Speicher bei
  await A.page.click(`${ED} [data-act="test"]`);
  t.check('„Testwelt“ öffnet die Lobby, A lädt ein', await stateIs(A, 'lobby'));
  await B.page.click(way('join'));
  const test7 = await connect(A, B);
  metrics.testWorld = test7;
  t.check('B tritt der Testwelt bei, beide spielen mit gleichem Stand', test7.ok && sameHead(await head(A), await head(B)), `${test7.ms} ms`);
  await loaded(A);
  await loaded(B);
  const seeA = await dbg(A, (d, [a, b]) => [d.block(...a), d.block(...b), d.block(-2, 19, -5)], [W(FROM), W(TO)]);
  const seeB = await dbg(B, (d, [a, b]) => [d.block(...a), d.block(...b), d.block(-2, 19, -5)], [W(FROM), W(TO)]);
  t.check('A sieht den versetzten Weg in der Testwelt', seeA.join() === 'block.grass,block.stone,block.stone', seeA.join());
  t.check('B sieht denselben versetzten Weg', seeB.join() === seeA.join(), seeB.join());
  const inStore = await ses(B, (s, [a, b]) => {
    const place = s.net.store.peek().places[0].place;
    const at = (c) => { const hit = place.cells.find((x) => x[0] === c[0] && x[1] === c[1] && x[2] === c[2]); return hit ? place.palette[hit[3]] : null; };
    return { id: place.id, from: at(a), to: at(b) };
  }, [FROM, TO]);
  t.check('B hat die Ortsfassung des Entwurfs über den Abgleich erhalten (eigener Speicher)', inStore?.id === 'weidenhang' && inStore.from === null && inStore.to === 'block.stone', JSON.stringify(inStore));
  const onPath = [W(TO)[0], W(TO)[1] + 1, W(TO)[2]];
  await dbg(B, (d, pos) => d.request('block.set', { pos, blockId: 'block.plank' }), onPath);
  const built7 = await until(A, (d, pos) => d.block(...pos) === 'block.plank', onPath);
  t.check('B setzt eine Planke auf das versetzte Wegstück, A sieht sie', !!built7);
  await dbg(A, (d) => d.look(0.35, -0.75));
  await dbg(B, (d) => d.look(-0.2, -0.8));
  await frames(A, 5);
  await frames(B, 5);
  await shot(A, '7-testwelt-A.png');
  await shot(B, '7-testwelt-B.png');
  keep(A); keep(B);
} catch (err) {
  t.check(`Lauf ohne Abbruch: ${String(err?.message || err).split('\n')[0]}`, false, (err?.stack || '').split('\n').slice(1, 3).join(' | '));
  await shot(A, 'abbruch-A.png');
  await shot(B, 'abbruch-B.png');
} finally {
  keep(A); keep(B);
  await A.close();
  await B.close();
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/0e.mjs\nArbeitskopie: ${WHERE}\nNode ${process.version}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
