// k02.mjs — Tor zu den Korrekturen N3, B8, N2, N8, N5 und N4: gemeinsam sichern, während beide weiterspielen · Pause mit offener Verbindung ·
// Abschied · Welt startet nicht · Aussetzer der Leitung (über tests/router.mjs). Zwei Profile, echte Verbindung, dazu eine laufende Szene. Aufruf vom Wurzelverzeichnis der Arbeitskopie:
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:<port> GLIMMER_PLAYWRIGHT=<playwright> \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k02.mjs [teil…]
//
// Teile: sichern gestalten pause abschied start szene ausfall ausfallszene (ohne Angabe alle). Der Testtreiber hält jede Seite sichtbar. Deshalb überschreibt
// hide() document.visibilityState, hält die Bildschleife an und löst visibilitychange aus. Der echte Tabwechsel gehört in die Geräteprobe 0T.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, assertServer, closeAll, closeApp, devApp, launch, openContext, runDir, sleep, tally, mod } from '../lib.mjs';
import { WIN, connect, dbg, newWorld, sameLive, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import * as H from './szene-hilfen.mjs';
import { sceneWorld } from '../szenen/welt.mjs';
import { PROBE } from '../szenen/probe.js';
import { createRouter } from '../router.mjs';

await assertServer();
const only = process.argv.slice(2);
const run = runDir('k02', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, metrics = { adresse: BASE, arbeitskopie: WHERE }, logs = [];
const browser = await launch();
const btn = (act) => `${WIN} .glim-panel [data-act="${act}"]`;
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 72 });

// ---------- Hilfen ----------
const text = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim-panel`)?.innerText.replace(/\s+/g, ' ') ?? '', WIN);
const textIs = async (p, want, timeout = 2000) => {
  const t0 = Date.now();
  for (;;) { const now = await text(p); if (now.includes(want)) return Date.now() - t0; if (Date.now() - t0 > timeout) return null; await sleep(25); }
};
const buttons = (p) => p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-panel button`)].map((b) => `${b.textContent}${b.classList.contains('primary') ? '*' : ''}`), WIN);
/** Seite verdecken oder wieder zeigen: Sichtbarkeit, Ereignis und angehaltene Bildschleife. */
const hide = (p, on) => p.page.evaluate((on) => {
  if (!window.__raf) {
    window.__raf = window.requestAnimationFrame.bind(window);
    const wait = window.__wait = [];
    window.requestAnimationFrame = (f) => (window.__verdeckt ? (wait.push(f), 0) : window.__raf(f));
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (window.__verdeckt ? 'hidden' : 'visible') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => !!window.__verdeckt });
  }
  window.__verdeckt = on;
  document.dispatchEvent(new Event('visibilitychange'));
  if (!on) for (const f of window.__wait.splice(0)) window.__raf(f);
}, on);
async function person(tag, init = null) {
  const p = await openContext(browser, { tag: `${tag}: `, width: 900, height: 640, init });
  p.tag = tag;
  await devApp(p.page);
  return p;
}
async function pair(name, { initA = null, initB = null, join = true } = {}) {
  const [A, B] = await Promise.all([person('A', initA), person('B', initB)]);
  await newWorld(A, name);
  await B.page.click(way('join'));
  if (join && !(await connect(A, B)).ok) throw new Error('Die Profile spielen nicht gemeinsam');
  if (join) await sleep(1200);
  return [A, B];
}
/** Nach einem Ende: neue Einladung und Beitritt über die Knöpfe der Tafeln. */
async function rejoin(A, B, router = null) {
  await A.page.click(btn('again'));
  await B.page.click(btn('again'));
  return (await connect(A, B, router)).ok;
}
async function end(...people) { for (const p of people) { logs.push(...p.logs); await p.close(); } }
async function section(name, fn) {
  if (only.length && !only.includes(name)) return;
  const t0 = Date.now();
  t.note(`--- ${name}`);
  try { await fn(); } catch (err) { t.check(`${name}: ohne Abbruch`, false, err.stack); }
  metrics[`${name}Sekunden`] = Math.round((Date.now() - t0) / 1000);
}
/** Graben und Bauen im Takt: Planke setzen, wieder abbauen. Zählt jeden Wunsch und jede Antwort. */
const work = (p, ms) => dbg(p, (d, ms) => {
  const me = d.me().pos.map(Math.floor), o = d.other().pos, free = (c) => Math.hypot(c[0] + 0.5 - o[0], c[2] + 0.5 - o[2]) > 1.6 && d.block(...c) === 'block.air' && d.block(c[0], c[1] - 1, c[2]) !== 'block.air';
  let cell = null;
  for (let y = 1; y >= -1 && !cell; y -= 1) for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [2, -2], [-2, 2]]) { const c = [me[0] + x, me[1] + y, me[2] + z]; if (!cell && free(c)) cell = c; }
  const w = window.__werk = { cell, asked: 0, sure: 0, no: [], busy: false };
  w.timer = setInterval(() => {
    if (d.pending() || w.busy) return;
    const before = d.lastResult()?.actionId ?? 0, there = d.block(...cell) === 'block.air';
    if (!d.request(there ? 'block.set' : 'block.remove', there ? { pos: cell, blockId: 'block.plank' } : { pos: cell })) return;
    w.asked += 1;
    w.busy = true;
    const look = setInterval(() => { const r = d.lastResult(); if (!r || r.actionId <= before) return; clearInterval(look); w.busy = false; if (r.accepted) w.sure += 1; else w.no.push(r.reason); }, 4);
  }, ms);
  return cell;
}, ms);
const rest = async (p) => { await p.page.evaluate(() => clearInterval(window.__werk.timer)); await sleep(700); return p.page.evaluate(() => { const { asked, sure, no, busy } = window.__werk; return { asked, sure, no, busy }; }); };
/** Das Schreiben von B dauert so lange: So bleibt das Fenster „Sichern“ groß genug für eine Bedienung. */
// Langsamer Speicher: Er nimmt den Stand sofort an und antwortet spät. Später annehmen darf er nicht, put entscheidet beim Aufruf (S9)
const slow = (p, ms) => ses(p, (s, ms) => { const st = s.net.store, put = st.put; window.__put = put; st.put = async (cp) => (await Promise.all([put.call(st, cp), new Promise((r) => setTimeout(r, ms))]))[0]; }, ms);
const fast = (p) => ses(p, (s) => { s.net.store.put = window.__put; });

// ---------- N3 · Gemeinsam sichern, während die andere weiterbaut ----------
await section('sichern', async () => {
  const [A, B] = await pair('Rennen');
  const results = [];
  for (const [who, takt] of [[[B], 60], [[B], 0], [[A, B], 40]]) {
    for (const p of who) await work(p, takt);
    const saves = [];
    for (let i = 0; i < 20; i++) {
      saves.push(await ses(A, async (s) => { const t0 = performance.now(); const ok = await s.saveTogether(); return { ok, ms: Math.round(performance.now() - t0), text: document.querySelector('.win[data-app="glimmer"] .glim-hud-status.is-on')?.textContent ?? '' }; }));
      await sleep(60 + Math.random() * 120);
    }
    const done = [];
    for (const p of who) done.push({ tag: p.tag, ...await rest(p) });
    const live = await sameLive(A, B);
    results.push({ takt, gesichert: saves.filter((s) => s.ok).length, laengste: Math.max(...saves.map((s) => s.ms)), done, gleich: !!live });
    t.check(`20 Sicherungen, ${who.map((p) => p.tag).join(' und ')} baut alle ${takt} ms: alle gelingen`, saves.every((s) => s.ok), J(saves.filter((s) => !s.ok)));
    t.check('jeder Wunsch wird beantwortet und angenommen', done.every((d) => d.asked > 5 && d.sure === d.asked && !d.busy), J(done));
    t.check('danach gleiche Fingerabdrücke', !!live, J(live));
  }
  metrics.sichern = results;
  const heads = await Promise.all([A, B].map((p) => ses(p, async (s) => { await s.net.store.flush(); return s.net.store.status().rev; })));
  t.check('beide Speicher stehen auf derselben Revision', heads[0] === heads[1], J(heads));
  await end(A, B);
});

// ---------- B8 · Sichern unterbricht niemanden ----------
await section('gestalten', async () => {
  const [A, B] = await pair('Gestalten');
  const av = `${WIN} [data-view="avatar"]`;
  await ses(A, (s) => { s.play.openAvatar(); });
  await A.page.locator(av).waitFor();
  const hair = A.page.locator(`${av} [data-field="hair"] [role="radio"][aria-checked="false"]:not([data-lock])`).first();
  const want = await hair.getAttribute('data-value');
  await hair.click();
  await B.page.locator(`${WIN} canvas`).first().focus();
  await B.page.keyboard.press('Escape');
  await B.page.click(btn('save'));
  t.check('die andere sichert über ihr Spielmenü', await B.page.waitForFunction((w) => /Auf beiden Geräten gesichert/.test(document.querySelector(`${w} .glim-hud-status`)?.textContent ?? ''), WIN, { timeout: 6000 }).then(() => true, () => false));
  const picked = () => A.page.evaluate((s) => document.querySelector(`${s} [data-field="hair"] [aria-checked="true"]`)?.dataset.value ?? null, av);
  t.check('der Figuren-Editor bleibt offen, die Frisur bleibt gewählt', await picked() === want, `${await picked()} · ${want}`);
  await shot(A, 'b8-editor-nach-dem-sichern');

  await slow(B, 1500);
  const asked = ses(A, (s) => s.saveTogether());
  t.check('Sichern läuft', await stateIs(A, 'saving', 2000));
  await A.page.click(`${av} [data-act="save"]`);
  const mid = await ses(A, (s) => ({ state: s.state, rev: s.play.debug.rev(), hair: s.play.debug.records().look[s.play.debug.actorId]?.hair ?? null }));
  t.check('„Speichern“ während des Sicherns wartet', mid.state === 'saving' && String(mid.hair) !== want, J(mid));
  t.check('dieses Sichern gelingt', await asked === true);
  t.check('danach kommt die Frisur an', await until(A, (d, want) => String(d.records().look[d.actorId]?.hair) === want, want, 2000) === true);
  t.check('beide Stände sind gleich', !!await sameLive(A, B));

  // Herstellen: Tafel offen, drei Aufträge während des Sicherns
  await A.page.locator(`${WIN} canvas`).first().focus();
  await dbg(A, (d) => { d.look(0, 1.2); });
  const open = await dbg(A, async (d) => { d.look(0, 1.4); await new Promise((r) => setTimeout(r, 200)); d.act('use'); return d.panel(); });
  t.note(`Tafel: ${J(open)}`);
  const second = ses(A, (s) => s.saveTogether());
  await stateIs(A, 'saving', 2000);
  const queued = await dbg(A, (d) => { const bar = d.bar(); const out = []; for (let i = 0; i < 10; i++) { bar.push(bar.shift()); out.push(d.request('inventory.bar', { bar: [...bar] })); } return { out, want: bar, panel: d.panel() }; });
  t.check('höchstens acht Wünsche warten, die Tafel bleibt offen', queued.out.filter(Boolean).length === 8 && J(queued.panel) === J(open), J(queued));
  t.check('auch dieses Sichern gelingt', await second === true);
  await fast(B);
  await sleep(500);
  t.check('alle wartenden Wünsche sind ausgeführt, beide Stände gleich', await dbg(A, (d) => d.lastResult()?.accepted) && !!await sameLive(A, B));

  // Wer beim Sichern läuft, läuft danach weiter
  await dbg(A, (d) => d.closeViews());
  await A.page.keyboard.down('KeyW');
  await sleep(300);
  await ses(A, (s) => s.saveTogether());
  const p0 = await dbg(A, (d) => d.sim.readState() && d.me().pos);
  await sleep(500);
  const p1 = await dbg(A, (d) => d.me().pos);
  await A.page.keyboard.up('KeyW');
  const weg = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
  t.check('wer beim Sichern läuft, läuft danach weiter', weg > 0.5, `${weg.toFixed(2)} Blöcke in einer halben Sekunde`);
  await end(A, B);
});

// ---------- N2 · Kurze Pause ----------
await section('pause', async () => {
  const [A, B] = await pair('Pause');
  await dbg(B, (d) => d.request('look.set', { look: { ...d.records().look[d.actorId], name: 'Bo' } }));
  await until(A, (d) => d.records().look[d.otherId]?.name === 'Bo');
  const names = { A: 'Deine Mitspielerin', B: 'Bo' };
  const clock = async () => [await dbg(A, (d) => d.tick()), await dbg(B, (d) => d.tick())];
  /** p geht, o bleibt. */
  async function away(p, o) {
    await hide(p, true);
    const ms = await textIs(o, `${names[p.tag]} ist gerade nicht am Spiel. Es geht von selbst weiter.`);
    t.check(`${p.tag} verdeckt: ${o.tag} liest es binnen einer Sekunde`, ms !== null && ms < 1000, `${ms} ms · ${await text(o)}`);
    t.check(`${o.tag}: Titel und Knöpfe`, (await text(o)).startsWith('Kurze Pause') && J(await buttons(o)) === J(['Neu verbinden', 'Zum Startmenü']), J(await buttons(o)));
    const c0 = await clock();
    await sleep(1500);
    const c1 = await clock();
    t.check('beide Uhren stehen', J(c0) === J(c1), J([c0, c1]));
  }
  await sleep(300);
  await away(A, B);
  await shot(B, 'n2-pause');
  const no = await dbg(B, (d) => { const me = d.me().pos.map(Math.floor); return { rev: d.rev(), sent: d.request('block.remove', { pos: [me[0] + 1, me[1] - 1, me[2]] }), pending: d.pending() }; });
  await sleep(300);
  t.check('kein Bauwunsch wird angenommen', no.sent === false && !no.pending && await dbg(B, (d) => d.rev()) === no.rev, J(no));
  await sleep(8000);
  t.check('nach mehr als sieben Sekunden besteht die Verbindung noch', await stateIs(A, 'paused', 100) && (await text(B)).startsWith('Kurze Pause'));
  const back = async (p) => {
    const c0 = await clock();
    await hide(p, false);
    const on = await stateIs(A, 'playing', 2000) && await stateIs(B, 'playing', 2000);
    const moved = await until(A, (d, c) => d.tick() > c + 5, c0[0], 3000) && await until(B, (d, c) => d.tick() > c + 5, c0[1], 3000);
    t.check(`${p.tag} zurück: beide laufen ohne Klick weiter, ohne Tafel`, on && !!moved && !await text(A) && !await text(B));
    t.check('gleicher Fingerabdruck', !!await sameLive(A, B));
  };
  await back(A);
  await away(B, A);
  await back(B);

  // Beide weg, in beiden Reihenfolgen zurück
  for (const [first, second] of [[A, B], [B, A]]) {
    await hide(A, true);
    await hide(B, true);
    await sleep(400);
    await hide(first, false);
    t.check(`beide weg, ${first.tag} zuerst zurück: Die Pause bleibt`, await textIs(first, `${names[second.tag]} ist gerade nicht am Spiel`) !== null && await stateIs(first, 'paused', 100));
    await back(second);
  }
  // Tasten wirken danach ohne Klick
  await dbg(B, (d) => d.look(0, 0));
  const w0 = await dbg(B, (d) => d.me().pos);
  await B.page.keyboard.down('KeyW');
  const went = await until(B, (d, p) => Math.hypot(d.me().pos[0] - p[0], d.me().pos[2] - p[2]) > 0.4, w0, 3000);
  await B.page.keyboard.up('KeyW');
  t.check('die Tasten wirken nach der Pause sofort', !!went);

  // Ein Wunsch, der beim Verdecken schon unterwegs ist: A hält an, bevor er ankommt
  const r0 = await dbg(B, (d) => d.lastResult()?.actionId ?? 0);
  await Promise.all([hide(A, true), dbg(B, (d) => { for (let i = 0; i < 3; i++) { const bar = d.bar(); d.request('inventory.bar', { bar: [...bar.slice(1), bar[0]] }); } })]);
  await stateIs(B, 'paused', 2000);
  await sleep(400);
  await back(A);
  t.check('kein Wunsch rund um die Pause geht verloren', await until(B, (d, r) => d.lastResult()?.actionId === r + 3 && d.lastResult().accepted && !d.pending(), r0, 3000) === true, J(await dbg(B, (d) => d.lastResult())));

  // Verdeckt während des Sicherns: Danach steht die Welt, bis beide da sind. Die Musik spielt beim Sichern und schweigt in der Pause (D1)
  const hushed = (p) => dbg(p, (d) => d.audio().music.hushed);
  for (const [p, o] of [[A, B], [B, A]]) {
    await slow(B, 900);
    const saving = ses(A, (s) => s.saveTogether());
    await stateIs(A, 'saving', 2000);
    await hide(p, true);
    t.check(`${p.tag} verdeckt beim Sichern: Der Zustand bleibt saving`, await stateIs(A, 'saving', 50));
    t.check('die Musik spielt beim Sichern weiter', await hushed(A) === false);
    t.check('das Sichern gelingt trotzdem', await saving === true);
    t.check('danach steht die Welt für beide', await stateIs(A, 'paused', 1000) && await stateIs(B, 'paused', 1000) && !await dbg(A, (d) => d.running()) && !await dbg(B, (d) => d.running()));
    t.check('und die Musik schweigt auf beiden', await hushed(A) && await hushed(B));
    t.check('aus der Pause heraus lässt sich nicht sichern, sie bleibt still', await ses(A, (s) => s.saveTogether()) === false && await hushed(A) && await stateIs(A, 'paused', 50));
    await fast(B);
    await hide(o, false);
    await back(p);
    t.check('danach spielt sie wieder', !await hushed(A) && !await hushed(B));
  }

  // Verbindungsende während der Pause: neue Codes statt endloser Pause
  await hide(A, true);
  await textIs(B, 'Kurze Pause');
  await ses(A, (s) => { s.net.peer.close(); });
  t.check('Verbindung weg während der Pause: B liest es', await textIs(B, 'Die Verbindung ist getrennt', 4000) !== null && (await buttons(B)).includes('Erneut beitreten*'), await text(B));
  await hide(A, false);
  await sleep(300);
  t.check('A kommt zurück und sieht dasselbe', (await text(A)).includes('Die Verbindung ist getrennt') && await stateIs(A, 'paused', 100), await text(A));
  t.check('mit neuen Codes geht es weiter', await rejoin(A, B) && !!await sameLive(A, B));

  // „Neu verbinden“ aus der Pause
  await hide(A, true);
  await textIs(B, 'Kurze Pause');
  await B.page.click(btn('again'));
  t.check('„Neu verbinden“ führt in die Lobby', await stateIs(B, 'lobby', 2000));
  await hide(A, false);
  t.check('A erfährt vom Ende', await textIs(A, 'Die Verbindung ist getrennt', 3000) !== null);
  await A.page.click(btn('again'));
  await hide(B, true);                                                    // B holt den Code aus dem Messenger
  t.check('Beitritt mit verdeckter Seite', await (async () => { await connectHidden(A, B); return await stateIs(A, 'paused', 15000) && await stateIs(B, 'paused', 3000); })());
  t.check('A liest gleich, dass B fehlt', (await text(A)).includes('Bo ist gerade nicht am Spiel'), await text(A));
  await back(B);
  await end(A, B);
});
async function connectHidden(host, guest) {
  const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
  const code = async (p, f) => { for (let i = 0; i < 200; i++) { const v = await p.page.evaluate((s) => document.querySelector(s)?.value ?? '', area(f)); if (/=\s*$/.test(v)) return v; await sleep(50); } throw new Error(`kein Code ${f}`); };
  const put = (p, f, v, act) => p.page.evaluate(([s, v, b]) => { const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector(b).click(); }, [area(f), v, `${WIN} .glim-lobby button[data-act="${act}"]`]);
  await put(guest, 'invite', await code(host, 'invite'), 'join');
  await put(host, 'answer', await code(guest, 'answer'), 'connect');
}

// ---------- N8 · Abschied ----------
await section('abschied', async () => {
  const LEFT = 'Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen.';
  let [A, B] = await pair('Abschied');
  const leaves = {
    'geht ins Startmenü': (p) => H.leave(p),
    'schließt das Fenster': (p) => closeApp(p.page),
    'lädt neu': (p) => p.page.reload(),
  };
  const reopen = async (p) => { if (await p.page.$(`${WIN} .glim`) === null || !await stateIs(p, 'menu', 500)) await devApp(p.page); await stateIs(p, 'menu'); };
  const worldId = await ses(A, (s) => s.net.store.head().worldId);
  for (const [what, go] of Object.entries(leaves)) {
    for (const [p, o] of [[A, B], [B, A]]) {
      const t0 = Date.now();
      const read = textIs(o, LEFT, 4000);
      await go(p);
      await read;
      const ms = Date.now() - t0;
      t.check(`${p.tag} ${what}: ${o.tag} liest es binnen zwei Sekunden`, (await text(o)).startsWith(LEFT) && ms < 2500, `${ms} ms samt Bedienung · ${await text(o)}`);
      t.check('„Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück', J(await buttons(o)) === J(['Zum Startmenü*', o.tag === 'A' ? 'Neue Einladung' : 'Erneut beitreten']), J(await buttons(o)));
      if (what === 'lädt neu' && p === A) await shot(o, 'n8-verlassen');
      await o.page.click(btn('menu'));
      await stateIs(o, 'menu');
      await reopen(p);
      await A.page.locator(`${WIN} .glim-world[data-world="${worldId}"] [data-act="open-world"]`).click();
      await B.page.click(way('join'));
      if (!(await connect(A, B)).ok) throw new Error('kein Wiedersehen');
      await sleep(400);
    }
  }
  // Schlägt das Sichern hier fehl, behauptet die Tafel es nicht
  await ses(B, (s) => { s.net.store.put = async () => { throw Object.assign(new Error('Probe: voll'), { code: 'quota' }); }; });
  await A.page.close({ runBeforeUnload: true });                          // geschlossener Tab
  t.check('A schließt den Tab: B liest es binnen zwei Sekunden', await textIs(B, 'hat das Spiel verlassen') !== null, await text(B));
  await sleep(500);
  t.check('ohne gelungenes Sichern entfällt der Satz', (await text(B)).includes('Ihr könnt jederzeit weiterspielen.') && !(await text(B)).includes('gesichert'), await text(B));
  await end(A, B);

  // Absturz statt Abschied: kein „hat das Spiel verlassen“
  [A, B] = await pair('Absturz');
  const cdp = await B.ctx.newCDPSession(B.page);
  cdp.send('Page.crash').catch(() => {});
  t.check('Seite von B stürzt ab: A hält an', await stateIs(A, 'paused', 15000));
  t.check('und liest von einer Störung, nicht von einem Abschied', !(await text(A)).includes('verlassen') && /Verbindung|kam einige Sekunden/.test(await text(A)), await text(A));
  await end(A);
  logs.push(...B.logs);
  await B.ctx.close().catch(() => {});
});

// ---------- N5 · Die Welt startet nicht ----------
const NO_GL = () => { const G = HTMLCanvasElement.prototype.getContext; window.__ohne = true; HTMLCanvasElement.prototype.getContext = function (kind, ...r) { return window.__ohne && /webgl/.test(kind) ? null : G.call(this, kind, ...r); }; };
await section('start', async () => {
  for (const broken of ['B', 'A']) {
    const [A, B] = await pair('OhneBild', { [`init${broken}`]: NO_GL, join: false });
    connect(A, B).catch(() => {});
    const [bad, good] = broken === 'A' ? [A, B] : [B, A];
    t.check(`WebGL fehlt auf ${broken}: Tafel mit Grund`, await textIs(bad, 'Die Welt startet auf diesem Gerät nicht Der Browser stellt keine 3D-Grafik bereit. Schließe andere Tabs, lade die Seite neu oder nimm einen anderen Browser.', 20000) !== null, await text(bad));
    t.check('nur „Zum Startmenü“', J(await buttons(bad)) === J(['Zum Startmenü*']), J(await buttons(bad)));
    t.check(`${good.tag} hält an und nennt den Grund`, await textIs(good, 'Auf dem anderen Gerät ließ sich die Welt nicht starten. Dein Stand ist gesichert.', 4000) !== null && await stateIs(good, 'paused', 100), await text(good));
    if (broken === 'B') { await shot(B, 'n5-hier'); await shot(A, 'n5-drueben'); }
    t.check('keine Reste auf der Spielfläche', await bad.page.evaluate((w) => document.querySelector(`${w} .glim-stage`).childElementCount, WIN) === 0);
    await bad.page.click(btn('menu'));
    await good.page.click(btn('menu'));
    await bad.page.evaluate(() => { window.__ohne = false; });
    await stateIs(bad, 'menu');
    await newWorld(bad, 'Danach');
    await good.page.click(way('join'));
    t.check('ohne Neuladen öffnet sich danach eine andere Welt', (await connect(bad, good)).ok && !!await sameLive(bad, good));
    bad.logs.splice(0, bad.logs.length, ...bad.logs.filter((l) => !/Welt starten|WebGL 2 nicht/.test(l)));
    await end(A, B);
  }
  // „Abbrechen“ aus dem Abgleich, beim ersten Verbinden und mit einer Partie, die schon läuft
  const [A, B] = await pair('Abbrechen', { join: false });
  await ses(B, (s) => { const st = s.net.store, take = st.importState; st.importState = async (...a) => { await new Promise((r) => setTimeout(r, 4000)); return take.apply(st, a); }; });
  connect(A, B).catch(() => {});
  t.check('der Abgleich bietet „Abbrechen“', await stateIs(B, 'syncing') && J(await buttons(B)) === J(['Abbrechen']), J(await buttons(B)));
  await B.page.click(btn('cancel'));
  t.check('„Abbrechen“ führt ins Startmenü', await stateIs(B, 'menu', 2000));
  t.check('A bleibt nicht im Abgleich hängen', await stateIs(A, 'paused', 3000) && (await text(A)).includes('hat das Spiel verlassen'), await text(A));
  await B.page.click(way('join'));
  await A.page.click(btn('again'));
  t.check('neuer Versuch gelingt', (await connect(A, B)).ok);
  await work(A, 50);
  await sleep(700);
  await rest(A);
  const before = await sameLive(A, B);
  await ses(A, (s) => { s.net.peer.close(); });
  await stateIs(B, 'paused', 4000);
  await ses(B, (s) => { const st = s.net.store, read = st.exportState; st.exportState = async (...a) => { await new Promise((r) => setTimeout(r, 4000)); return read.apply(st, a); }; });
  await A.page.click(btn('again'));
  await B.page.click(btn('again'));
  connect(A, B).catch(() => {});
  await stateIs(B, 'syncing');
  await sleep(600);
  await B.page.click(btn('cancel'));
  await stateIs(B, 'menu');
  await ses(B, (s) => s.settled());
  const kept = await ses(B, async (s, id) => (await (await s.library()).list()).find((w) => w.worldId === id)?.head ?? null, before.worldId);
  t.check('Abbrechen mitten im Wiederverbinden verliert keinen Stand', !!kept && kept.rev >= before.rev, J({ before, kept }));
  await end(A, B);
});

// ---------- Szenen: Anhalten, Zurückstellen und Weiterlaufen ----------
await section('szene', async () => {
  const { allScenes } = await import(mod('glimmer/scene/list.js'));
  const scenes = allScenes(PROBE);
  const [A, B] = await Promise.all([H.profile(browser, 'A', 'computer', PROBE), H.profile(browser, 'B', 'computer', PROBE)]), two = [A, B];
  const world = sceneWorld(scenes.find((s) => s.id === 'probe.alles'), { scenes });
  world.records.sceneSeen = { ...world.records.sceneSeen, 'probe.alles': { day: 3, how: 'alt' }, 'probe.kurz': { day: 3, how: 'alt' } };
  await H.play(A, B, world);
  await sleep(1500);
  const beatIs = (p, b, timeout = 40000) => H.until(p, (d, b) => { const l = d.film().live; return l?.phase === 'spielt' && l.beat === b ? l : null; }, b, timeout);
  const main = (p) => dbg(p, (d) => d.film().main);
  const hold = async (p, o, what) => {
    await hide(p, true);
    t.check(`${what}: ${p.tag} verdeckt, ${o.tag} liest es`, await textIs(o, 'ist gerade nicht am Spiel. Es geht von selbst weiter.') !== null);
    const before = await dbg(o, (d) => ({ t: d.film().live?.t, beat: d.film().live?.beat, tick: d.tick() }));
    await sleep(900);
    const later = await dbg(o, (d) => ({ t: d.film().live?.t, beat: d.film().live?.beat, tick: d.tick() }));
    t.check(`${what}: das Bild der Szene steht`, J(before) === J(later), J([before, later]));
  };
  const back = async (p, what) => {
    await hide(p, false);
    t.check(`${what}: ohne Klick weiter, Tafel weg`, await stateIs(A, 'playing', 2000) && await stateIs(B, 'playing', 2000) && !await text(A) && !await text(B));
  };
  await dbg(A, (d) => d.startScene('probe.alles'));
  await H.both(two, (p) => beatIs(p, 0));
  await hold(A, B, 'Abschnitt ohne Text');
  await shot(B, 'szene-pause');
  await back(A, 'Abschnitt ohne Text');
  const tick0 = await dbg(A, (d) => d.tick());

  // Erster Text: B stimmt zu, A geht und kommt zurück, dann stimmt A zu
  await H.both(two, (p) => beatIs(p, 2));
  await H.agree(B, 2);
  await hold(A, B, 'B hat zugestimmt');
  await back(A, 'B hat zugestimmt');
  t.check('die Zustimmung von B gilt noch', await H.until(A, (d) => d.film().main?.next.length === 1, null, 3000) === true, J(await main(A)));
  await H.agree(A, 2);
  t.check('mit A geht es weiter', (await H.both(two, (p) => beatIs(p, 3))).every(Boolean));

  // Zweiter Text: beide drücken, während die Gastgeberin sichert
  await H.both(two, (p) => beatIs(p, 4));
  await H.both(two, (p) => H.until(p, (d) => d.film().live.t > 0.3));
  await slow(B, 1800);
  let saving = ses(A, (s) => s.saveTogether());
  await stateIs(A, 'saving', 2000);
  await H.both(two, (p) => H.agree(p, 4));
  t.check('beim Sichern gedrückt: Der Datensatz bleibt, wie er ist', (await main(A)).beat === 4 && !(await main(A)).next.length && await stateIs(A, 'saving', 50), J(await main(A)));
  t.check('Sichern mitten in der Szene gelingt', await saving === true);
  t.check('danach zählen beide Zustimmungen', (await H.both(two, (p) => beatIs(p, 5))).every(Boolean));

  // Entscheidung: beide antworten während des Sicherns, danach geht die Gastgeberin noch vor dem Ende des Sicherns
  for (const b of [8]) { await H.both(two, (p) => beatIs(p, b, 60000)); await H.both(two, (p) => H.agree(p, b)); }
  await H.both(two, (p) => beatIs(p, 9));
  await H.both(two, async (p) => { for (let i = 0; i < 40 && !await p.page.locator(`${WIN} .glim-scene [data-answer="verbinden"]`).isVisible(); i++) { await H.next(p).catch(() => {}); await sleep(150); } });
  saving = ses(A, (s) => s.saveTogether());
  await stateIs(A, 'saving', 2000);
  await H.both(two, (p) => H.choose(p, 'verbinden'));
  await hide(A, true);
  t.check('Sichern mit Antworten gelingt', await saving === true);
  t.check('danach Pause, weil A fehlt, die Antworten warten', await stateIs(B, 'paused', 2000) && await stateIs(A, 'paused', 2000) && (await main(A)).beat === 9);
  await fast(B);
  await back(A, 'Entscheidung');
  t.check('beide Antworten kommen an, die Szene geht weiter', (await H.both(two, (p) => beatIs(p, 10, 15000))).every(Boolean), J(await main(A)));
  t.check('die Spieluhr stand die ganze Szene über', await dbg(A, (d) => d.tick()) - tick0 <= 1);

  // Überspringen: B drückt, während eine eigene Meldung unterwegs ist, und die Gastgeberin geht
  await H.both(two, (p) => beatIs(p, 11));
  await H.both(two, (p) => H.until(p, (d) => d.film().live.t > 0.3));
  await slow(B, 1200);
  saving = ses(A, (s) => s.saveTogether());
  await stateIs(A, 'saving', 2000);
  await H.agree(B, 11);
  await sleep(200);
  t.check('die Zustimmung von B ist unterwegs', await dbg(B, (d) => d.pending()));
  await H.skip(B);
  await H.skip(A);
  await saving;
  await fast(B);
  const skipped = (p) => H.until(p, (d) => d.film().main?.id !== 'probe.alles' && d.film().seen['probe.alles']?.how === 'uebersprungen', null, 15000);
  t.check('„Überspringen“ kommt trotz offener Meldung an, die Szene endet', (await H.both(two, skipped)).every(Boolean), J(await main(A)));

  // Direkt nach der Szene: verdecken, sichern, weiterspielen
  await hide(B, true);
  t.check('direkt nach der Szene: Pause', await textIs(A, 'ist gerade nicht am Spiel') !== null);
  await back(B, 'direkt nach der Szene');
  // Die Prüfwelt hat danach noch fällige Szenen. Wer sie überspringt, landet im Spiel. Zwischen zwei Szenen liegen ein, zwei Bilder ohne
  // Szene: Vorbei ist es erst, wenn das Ende eine Sekunde hält.
  for (const until = Date.now() + 60000; Date.now() < until;) {
    if ((await H.both(two, (p) => H.over(p, 900))).every(Boolean)) { await sleep(1000); if ((await H.both(two, (p) => H.over(p, 50))).every(Boolean)) break; }
    if (await H.plays(A, (await main(A))?.id, 5000) && await H.plays(B, (await main(B))?.id, 5000)) await H.both(two, (p) => H.skip(p).catch(() => {}));
    await sleep(600);
  }
  const c0 = await dbg(A, (d) => d.tick());
  t.check('die Spieluhr läuft wieder, auf beiden Geräten', !!await until(A, (d, c) => d.tick() > c + 10, c0, 4000) && !!await until(B, (d, c) => d.tick() > c + 10, c0, 4000),
    J(await H.both(two, async (p) => ({ zustand: await ses(p, (s) => s.state), laeuft: await dbg(p, (d) => d.running()), uhr: await dbg(p, (d) => d.tick()) - c0, szene: (await main(p))?.id ?? null }))));
  t.check('gemeinsam sichern gelingt', await ses(A, (s) => s.saveTogether()) === true);
  const bar = await dbg(B, (d) => { const b = d.bar(); const want = [...b.slice(1), b[0]]; d.request('inventory.bar', { bar: want }); return want; });
  t.check('Wünsche von B gelten wieder', await until(B, (d, want) => JSON.stringify(d.bar()) === JSON.stringify(want), bar, 3000) === true);
  t.check('gleicher Fingerabdruck', !!await sameLive(A, B));
  await end(A, B);
});

// ---------- N4 · Aussetzer der Leitung ----------
const HUNG = 'Kurze Pause Die Verbindung hängt gerade. Wir versuchen es weiter, ihr müsst nichts tun.';
/** Leitung wieder da: Beide laufen ohne Klick weiter, mit demselben Stand. */
async function heals(A, B, router, what) {
  const peers = await Promise.all([A, B].map((p) => ses(p, (s) => { window.__peer ??= s.net.peer; return window.__peer === s.net.peer; })));
  router.cut(false);
  const t0 = Date.now();
  const on = await stateIs(A, 'playing', 20000) && await stateIs(B, 'playing', 20000);
  const ms = Date.now() - t0;
  const same = await sameLive(A, B, 10000);
  t.check(`${what}: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter`, on && peers.every(Boolean) && !await text(A) && !await text(B), `${ms} ms`);
  t.check(`${what}: gleicher Fingerabdruck`, !!same, J(same));
  return ms;
}
await section('ausfall', async () => {
  const router = await createRouter();
  const [A, B] = await pair('Aussetzer', { join: false });
  const both = (f) => Promise.all([A, B].map(f));
  if (!(await connect(A, B, router)).ok) throw new Error('Die Profile spielen nicht gemeinsam');
  await dbg(B, (d) => d.request('look.set', { look: { ...d.records().look[d.actorId], name: 'Bo' } }));
  await until(A, (d) => d.records().look[d.otherId]?.name === 'Bo');
  const heal = metrics.ausfallHeiltNachMs = {};

  // Kurz: Vier Sekunden merkt niemand
  await both((p) => ses(p, (s) => { window.__weg = []; s.on((x) => window.__weg.push(x)); }));
  router.cut(true);
  await sleep(4000);
  heal['4 s'] = await heals(A, B, router, '4 s Ausfall');
  t.check('4 s Ausfall: keine Tafel, die Partie lief durch', (await both((p) => p.page.evaluate(() => window.__weg.length))).every((n) => n === 0));

  // Beide bauen weiter, bis die Partie anhält
  await both((p) => work(p, 60));
  await sleep(600);
  router.cut(true);
  const hung = await both((p) => textIs(p, HUNG, 12000));
  t.check('Ausfall: Beide lesen nach gut sieben Sekunden, was los ist', hung.every((ms) => ms > 4500 && ms < 10000), J(hung));
  t.check('Ausfall: „Neu verbinden“ ist gleich da', (await both(buttons)).every((b) => J(b) === J(['Neu verbinden', 'Zum Startmenü'])), J(await both(buttons)));
  await both((p) => p.page.evaluate(() => clearInterval(window.__werk.timer)));
  await shot(A, 'n4-leitung-haengt');
  const clock = () => both((p) => dbg(p, (d) => d.tick()));
  const c0 = await clock();
  await sleep(1200);
  t.check('Ausfall: beide Uhren stehen', J(c0) === J(await clock()));
  // B schaut kurz weg und wieder hin: Die Leitung hängt immer noch
  await hide(B, true);
  await hide(B, false);
  t.check('Ausfall: Wer zurückkommt, liest wieder von der Leitung', (await text(B)) === (await text(A)) && (await text(B)).startsWith(HUNG), await text(B));
  heal['bauen'] = await heals(A, B, router, 'Ausfall beim Bauen');
  await both((p) => until(p, () => !window.__werk.busy, null, 5000));
  const done = await both(rest);
  t.check('Ausfall beim Bauen: Kein Wunsch ging verloren', done.every((d) => d.asked > 3 && d.sure === d.asked && !d.busy), J(done));

  // Abgemeldet und dann verstummt: Sie ist nicht am Spiel
  await hide(B, true);
  await textIs(A, 'Bo ist gerade nicht am Spiel');
  router.cut(true);
  await sleep(9000);
  const why = await both((p) => ses(p, (s) => [...s.net.hold].sort()));
  t.check('abgemeldet, dann Ausfall: Beide Gründe gelten, der Text bleibt bei der Mitspielerin', J(why) === J([['partner', 'quiet'], ['quiet', 'self']]) && (await text(A)).includes('Bo ist gerade nicht am Spiel. Es geht von selbst weiter.'), J(why));
  await hide(B, false);
  t.check('B kommt während des Ausfalls zurück und liest von der Leitung', (await text(B)).startsWith(HUNG), await text(B));
  heal['abgemeldet'] = await heals(A, B, router, 'abgemeldet, dann Ausfall');
  // Umgekehrt: Während des Ausfalls weg, die Leitung ist vor ihr wieder da
  router.cut(true);
  await textIs(A, HUNG, 12000);
  await hide(A, true);
  router.cut(false);
  t.check('A geht während des Ausfalls: B erfährt es, sobald die Leitung wieder da ist', await textIs(B, 'Deine Mitspielerin ist gerade nicht am Spiel', 20000) !== null && await stateIs(A, 'paused', 100), await text(B));
  heal['zurueck'] = await (await hide(A, false), heals(A, B, router, 'Leitung zuerst, dann A zurück'));

  // Gemeinsam sichern: kurzer Ausfall, langer Ausfall, Bitte des Gasts
  router.cut(true);
  let saving = ses(A, (s) => s.saveTogether());
  await sleep(4000);
  heal['sichern kurz'] = await heals(A, B, router, 'Sichern mit 4 s Ausfall');
  t.check('Sichern mit 4 s Ausfall: Es gelingt', await saving === true);
  router.cut(true);
  saving = ses(A, async (s) => { const ok = await s.saveTogether(); return { ok, state: s.state, hold: [...s.net.hold] }; });
  await sleep(8500);
  t.check('Sichern im Ausfall: Der Grund wird gemerkt, der Zustand bleibt saving', await stateIs(A, 'saving', 100) && J(await ses(A, (s) => [...s.net.hold])) === J(['quiet']));
  const late = await saving;
  t.check('Sichern im Ausfall: Es scheitert nach der Frist, danach steht die Welt', J(late) === J({ ok: false, state: 'paused', hold: ['quiet'] }) && (await text(A)).startsWith(HUNG) && !await dbg(A, (d) => d.running()), J(late));
  heal['sichern lang'] = await heals(A, B, router, 'Sichern im Ausfall');
  router.cut(true);
  await ses(B, (s) => s.askSave());
  await textIs(A, HUNG, 12000);
  const rev0 = await ses(A, (s) => s.net.store.confirmed()?.rev ?? 0);
  heal['bitte'] = await heals(A, B, router, 'Bitte um Sichern im Ausfall');
  t.check('Bitte um Sichern im Ausfall: Sie kommt danach an, beide sichern', await A.page.waitForFunction(([w, r]) => { const s = document.querySelector(`${w} .glim`)._glimmer.session; return s.state === 'playing' && s.net.store.confirmed()?.rev > r; }, [WIN, rev0], { timeout: 8000 }).then(() => true, () => false));

  // „Neu verbinden“, ohne die Frist abzuwarten. Ein offenes Spielmenü weicht der Tafel
  await A.page.locator(`${WIN} canvas`).first().focus();
  await A.page.keyboard.press('Escape');
  await A.page.locator(btn('resume')).waitFor();
  router.cut(true);
  await A.page.locator(btn('again')).waitFor({ timeout: 12000 });
  t.check('offenes Spielmenü beim Ausfall: Es geht zu, nur die Tafel steht da', (await text(A)).startsWith(HUNG) && await A.page.locator(`${WIN} .glim-panel`).count() === 1);
  await textIs(B, HUNG, 12000);
  await A.page.click(btn('again'));
  await B.page.click(btn('again'));
  t.check('„Neu verbinden“ führt beide sofort in die Lobby', await stateIs(A, 'lobby', 1000) && await stateIs(B, 'lobby', 1000));
  router.cut(false);
  t.check('mit neuen Codes geht es weiter', (await connect(A, B, router)).ok && !!await sameLive(A, B));
  await end(A, B);
  router.close();
});
await section('ausfallszene', async () => {
  const router = await createRouter();
  const { allScenes } = await import(mod('glimmer/scene/list.js'));
  const scenes = allScenes(PROBE);
  const two = await Promise.all(['A', 'B'].map((tag) => H.profile(browser, tag, 'computer', PROBE))), [A, B] = two;
  const world = sceneWorld(scenes.find((s) => s.id === 'probe.alles'), { scenes });
  world.records.sceneSeen = { ...world.records.sceneSeen, 'probe.alles': { day: 3, how: 'alt' }, 'probe.kurz': { day: 3, how: 'alt' } };
  await H.play(A, B, world, router);
  await sleep(1500);
  const beatIs = (p, b, timeout = 40000) => H.until(p, (d, b) => { const l = d.film().live; return l?.phase === 'spielt' && l.beat === b ? l : null; }, b, timeout);
  await dbg(A, (d) => d.startScene('probe.alles'));
  await H.both(two, (p) => beatIs(p, 2));
  router.cut(true);
  await H.agree(B, 2);                                                     // B stimmt zu, die Meldung hängt in der Leitung
  t.check('Szene: Beide lesen von der Leitung', (await H.both(two, (p) => textIs(p, HUNG, 12000))).every((ms) => ms !== null));
  await shot(B, 'n4-szene');
  const film = () => H.both(two, (p) => dbg(p, (d) => { const { live, main } = d.film(); return [live?.beat, live?.t, main?.next]; }));
  const f0 = await film();
  await sleep(900);
  t.check('Szene: Das Bild steht auf beiden Geräten', J(f0) === J(await film()), J(f0));
  metrics.szeneHeiltNachMs = await heals(A, B, router, 'Szene');
  t.check('Szene: Die Zustimmung aus dem Ausfall kommt an', await H.until(A, (d) => d.film().main?.next.length === 1, null, 5000) === true);
  await H.agree(A, 2);
  t.check('Szene: Mit A geht es weiter', (await H.both(two, (p) => beatIs(p, 3))).every(Boolean));
  await H.both(two, (p) => H.skip(p));
  t.check('Szene: Sie lässt sich danach überspringen', (await H.both(two, (p) => H.until(p, (d) => d.film().seen['probe.alles']?.how === 'uebersprungen', null, 15000))).every(Boolean));
  await end(A, B);
  router.close();
});

// ---------- Ende ----------
await closeAll(browser);
const bad = t.done(logs, /WebGL warning|pointer lock|GPU stall due to ReadPixels|Automatic fallback to software WebGL|Probe: voll|statischer Hintergrund aktiv|Gemeinsam sichern NetError: Das andere Gerät hat die Sicherung nicht rechtzeitig bestätigt|\[glimmer\] Speicher/);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'BERICHT.md'), `# K02 · Sichern, Pause, Abschied, Start (${run.id})\n\nGeprüft: ${WHERE} über ${BASE}${only.length ? `, nur ${only.join(', ')}` : ''}. Aufruf und Teile stehen im Kopf von \`tests/browser/k02.mjs\`. Verdeckte Seiten sind nachgebildet, der echte Tabwechsel gehört in die Geräteprobe 0T.\n\n\`\`\`text\n${t.lines.join('\n')}\n\`\`\`\n`);
process.exit(bad ? 1 : 0);
