// 0D-N · Verbindung — Prüftor im Browser:  node plan/glimmertal/tests/browser/0d-n.mjs
// Zwei getrennte Browserkontexte tauschen über die Lobby echte Einladung und Antwort aus (WebRTC, iceServers: []).
// Danach hello/Abgleich/ready und je Kanal eine Nachricht in beide Richtungen. Rollen tauschen, Verbindung abbrechen,
// neue Einladung. Falsche Antwort, dritte Verbindung, unverträgliche Fassung und gescheiterter Aufbau ergeben je einen
// verständlichen Zustand in der Lobby. Bildschirmfotos und Messwerte landen im Berichtsordner des Laufs.

import dgram from 'node:dgram';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, runDir, tally, closeAll } from '../lib.mjs';
import { checkpointFor } from '../fixtures/index.mjs';
import { lanAddress } from '../router.mjs';

await assertServer();
const run = runDir('0d-n');
const t = tally();
const logs = [];
const metrics = {};
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/0d-n.html`;
const shot = (p, name) => p.shot(path.join(run.dir, name));

// Zwischenstand mit Füllsatz, damit der echte Datenkanal mehrere Teile überträgt
const world = checkpointFor();
world.records.probe = {};
for (let i = 0; i < 300; i++) world.records.probe[`p${i}`] = { text: `Glimmerstein Nr. ${i} – Grüße aus dem Tal ✨🌾 `.repeat(4) };

const browser = await launch();
const opened = [];
async function player(tag, opts) {
  const p = await openContext(browser, { width: 480, height: 900, tag: `${tag}: ` });
  opened.push(p);
  p.tag = tag;
  await p.page.goto(PAGE);
  await p.page.waitForSelector('body[data-ready="1"]');
  if (opts) await start(p, opts);
  return p;
}
const start = (p, opts) => p.page.evaluate((o) => window.lab.start(o), opts);
const st = (p) => p.page.evaluate(() => window.lab.status());
const lobbyIs = (p, states, timeout = 15000) => p.page.waitForFunction((s) => s.includes(document.querySelector('.glim-lobby')?.dataset.state), states, { timeout });
const errorIs = (p, code, timeout = 15000) => p.page.waitForFunction((c) => document.querySelector('.glim-lobby')?.dataset.error === c, code, { timeout });
const until = (p, src, timeout = 15000) => p.page.waitForFunction(src, null, { timeout });
const area = (field) => `.glim-lobby textarea[data-field="${field}"]`;
const btn = (act) => `.glim-lobby button[data-act="${act}"]`;
async function readCode(p, field) {
  await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area(field), { timeout: 15000 });
  return p.page.inputValue(area(field));
}
async function enter(p, field, code, act) {
  await p.page.fill(area(field), code);
  await p.page.click(btn(act));
}
const alertShown = (p) => p.page.evaluate(() => {
  const a = document.querySelector('.glim-lobby-alert');
  return { visible: !!a && !a.hidden, text: a?.querySelector('p')?.textContent || '', button: a?.querySelector('button[data-act="new"]')?.textContent || '' };
});
/** Restzeit unter dem eigenen Code, null ohne Anzeige. */
const leftOf = (p) => p.page.evaluate(() => document.querySelector('.glim-lobby [data-until]:not([hidden])')?.textContent ?? null);
/** Der Knopf in der Meldung: Einladen kann nur die Gastgeberin. */
const AGAIN = { invite: 'Neuen Code einfügen', answer: 'Neue Einladung' };
async function codeError(p, field, code, act, want) {
  await enter(p, field, code, act);
  await errorIs(p, want, 8000).catch(() => {});
  const s = await st(p);
  const a = await alertShown(p);
  return { s, a, ok: s.error === want && a.visible && a.text.length > 20 && a.button === AGAIN[field] };
}
/** Kopieren über den Knopf in der Lobby, Code aus der Zwischenablage dieses Kontexts lesen. */
async function copyOut(p, field) {
  await p.page.click(`.glim-lobby-step:has(textarea[data-field="${field}"]) button[data-act="copy"]`);
  await p.page.waitForFunction(() => [...document.querySelectorAll('.glim-lobby button[data-act="copy"]')].some((b) => /Kopiert|Markiert/.test(b.textContent)), null, { timeout: 5000 });
  return p.page.evaluate(() => navigator.clipboard.readText());
}
/** In die Zwischenablage dieses Kontexts legen und „Einfügen“ drücken (Einfügen-Knopf der Lobby). */
async function pasteIn(p, code) {
  await p.page.evaluate((c) => navigator.clipboard.writeText(c), code);
  await p.page.click(btn('paste'));
}
/** Örtlicher STUN-Dienst: antwortet mit einer erfundenen öffentlichen Adresse, oder gar nicht (mute). → { url, asked, close() } */
async function stun({ mute = false } = {}) {
  const s = dgram.createSocket('udp4');
  const out = { asked: 0, close: () => s.close() };
  s.on('message', (m, from) => {
    if (m.length < 20 || m.readUInt16BE(0) !== 0x0001) return;
    out.asked += 1;
    if (mute) return;
    const body = Buffer.from([0x00, 0x20, 0x00, 0x08, 0x00, 0x01, 0, 0, 203, 0, 113, 7]);      // XOR-MAPPED-ADDRESS 203.0.113.7
    body.writeUInt16BE(from.port ^ 0x2112, 6);
    for (let i = 0; i < 4; i++) body[8 + i] ^= m[4 + i];
    const head = Buffer.from(m.subarray(0, 20));
    head.writeUInt16BE(0x0101, 0);
    head.writeUInt16BE(body.length, 2);
    s.send(Buffer.concat([head, body]), from.port, from.address);
  });
  await new Promise((r) => s.bind(0, '0.0.0.0', r));
  out.url = `stun:${await lanAddress()}:${s.address().port}`;
  return out;
}
async function bothReady(A, B) {
  await until(A, () => window.lab.status().ready?.length > 0, 20000);
  await until(B, () => window.lab.status().ready?.length > 0, 20000);
  return [await st(A), await st(B)];
}
/** Je Kanal eine Nachricht in beide Richtungen. */
async function exchange(A, B, label) {
  const sent = {
    aR: await A.page.evaluate(() => window.lab.send('reliable', { type: 'action', actorId: 'x', actionId: 1, kind: 'block.set', payload: { pos: [16, 1, 0], blockId: 'block.plank' } })),
    aF: await A.page.evaluate(() => window.lab.send('fast', { type: 'pose', tick: 7, actors: { a: { pos: [0, 20, 0] } } })),
    bR: await B.page.evaluate(() => window.lab.send('reliable', { type: 'result', actionId: 1, accepted: true, rev: 1, reason: null })),
    bF: await B.page.evaluate(() => window.lab.send('fast', { type: 'move', seq: 1, axes: { right: 0, forward: 1, jump: false }, yaw: 0.25, pitch: 0 })),
  };
  const has = (p, ch, type) => p.page.waitForFunction(([c, ty]) => window.lab.status().got.some((g) => g.ch === c && g.m.type === ty), [ch, type], { timeout: 5000 }).then(() => true, () => false);
  t.check(`${label}: zuverlässig A→B`, sent.aR && await has(B, 'reliable', 'action'));
  t.check(`${label}: schnell A→B`, sent.aF && await has(B, 'fast', 'pose'));
  t.check(`${label}: zuverlässig B→A`, sent.bR && await has(A, 'reliable', 'result'));
  t.check(`${label}: schnell B→A`, sent.bF && await has(A, 'fast', 'move'));
}

try {
  // ---------- 1 · A lädt ein, B tritt ohne Spielstand bei (Codes über Kopieren und Einfügen) ----------
  const A = await player('A', { role: 'host', checkpoint: world, actorId: 'a' });
  const B = await player('B', { role: 'guest' });
  await lobbyIs(A, ['waiting']);
  const s0 = await st(A);
  t.check('A: Lobby wartet auf Antwort, Zustand im Klartext', /Wartet auf Antwort/.test(s0.statusText), s0.statusText);
  await shot(A, '1-gastgeberin-wartet.png');
  const invA = await copyOut(A, 'invite');
  const PROTO = await A.page.evaluate(() => window.lab.versions.protocol);                // Präfix der Codes: GLIM<Protokoll>-
  t.check('A: Einladungscode einzeilig mit Präfix, Art und ID', new RegExp(`^GLIM${PROTO}-E-[a-z0-9]{8}-[dj][A-Za-z0-9_-]+=$`).test(invA), `${invA.length} Zeichen`);
  t.check('A: Restzeit steht unter dem Code', (await leftOf(A)) === 'Gilt noch 14 Minuten.', await leftOf(A));
  metrics.inviteLength = invA.length;
  await pasteIn(B, invA);
  await lobbyIs(B, ['waiting']);
  const ansB = await copyOut(B, 'answer');
  t.check('B: Antwortcode einzeilig, gleiche Einladungs-ID', ansB.startsWith(`GLIM${PROTO}-A-${invA.split('-')[2]}-`) && ansB.endsWith('='), `${ansB.length} Zeichen`);
  metrics.answerLength = ansB.length;
  const sb = await st(B);
  t.check('B: Lobby wartet auf die Gastgeberin, Zustand im Klartext', /Wartet auf die Gastgeberin/.test(sb.statusText), sb.statusText);
  t.check('B: Restzeit steht unter dem Antwortcode', (await leftOf(B)) === 'Gilt noch 14 Minuten.', await leftOf(B));
  await shot(B, '2-gast-antwort.png');
  await A.page.evaluate((c) => navigator.clipboard.writeText(c), ansB);
  await A.page.evaluate((sel) => { const b = document.querySelector(sel); b.click(); b.click(); }, btn('paste'));      // ungeduldig: zweimal „Einfügen“
  await lobbyIs(A, ['open']);
  await A.page.waitForTimeout(100);
  t.check('zweimal eingefügt: Der zweite Versuch wird still übergangen', (await alertShown(A)).visible === false && (await st(A)).error == null, (await alertShown(A)).text);
  await lobbyIs(B, ['open']);
  let [a1, b1] = await bothReady(A, B);
  t.check('beide Lobbys zeigen „Verbunden.“', a1.statusText === 'Verbunden.' && b1.statusText === 'Verbunden.');
  metrics.firstConnect = { inviteToOpenMs: a1.marks.open - a1.marks.mount, inviteToReadyMs: a1.marks.ready - a1.marks.mount, guestJoinToOpenMs: b1.marks.open - b1.marks.mount };
  t.note(`Einladung erzeugt → open: ${metrics.firstConnect.inviteToOpenMs} ms, → beide bereit: ${metrics.firstConnect.inviteToReadyMs} ms (Testtreiber, ohne Messenger-Wechsel)`);
  t.check('Zeit Einladung → open unter 10 s (technischer Anteil des Minutenziels)', metrics.firstConnect.inviteToOpenMs < 10000, `${metrics.firstConnect.inviteToOpenMs} ms`);
  t.check('Abgleich: gleicher Kopf auf beiden Seiten', JSON.stringify(a1.head) === JSON.stringify(b1.head) && a1.ready[0].head.hash === a1.head.hash, a1.head?.hash.slice(0, 12));
  t.check('Abgleich: neuer Gast erhielt den Zwischenstand in mehreren Teilen', a1.sync.transfers === 1);
  t.check('Figuren: Gastgeberin a, neuer Gast b', a1.ready[0].actorId === 'a' && b1.ready[0].actorId === 'b', `${a1.ready[0].actorId}/${b1.ready[0].actorId}`);
  t.check('keine Pause im Abgleich', !a1.pauses.length && !b1.pauses.length);
  await A.page.waitForTimeout(150);
  await shot(A, '3-verbunden-A.png');
  await shot(B, '3-verbunden-B.png');
  await exchange(A, B, 'Runde 1');

  // ---------- 2 · Rollen tauschen: B lädt ein, A tritt bei (gleicher Kopf, Codes über die Textfelder) ----------
  await start(B, { role: 'host', keepStore: true });
  await start(A, { role: 'guest', keepStore: true });
  const invB = await readCode(B, 'invite');
  await enter(A, 'invite', invB, 'join');
  const ansA = await readCode(A, 'answer');
  await enter(B, 'answer', ansA, 'connect');
  const [b2, a2] = await bothReady(B, A);
  metrics.swapConnect = { inviteToOpenMs: b2.marks.open - b2.marks.mount, inviteToReadyMs: b2.marks.ready - b2.marks.mount };
  t.note(`Rollentausch: Einladung → open ${metrics.swapConnect.inviteToOpenMs} ms, → bereit ${metrics.swapConnect.inviteToReadyMs} ms`);
  t.check('Rollentausch: B ist Gastgeberin und spielt weiter Figur b, A spielt a', b2.ready[0].role === 'host' && b2.ready[0].actorId === 'b' && a2.ready[0].actorId === 'a');
  t.check('Rollentausch: gleicher Kopf, keine Übertragung', b2.sync.transfers === 0 && JSON.stringify(a2.head) === JSON.stringify(b2.head));
  await exchange(B, A, 'Rollentausch');

  // ---------- 3 · Verbindung abbrechen (A schließt), neue Einladung mit neuem Gast ----------
  const tClose = Date.now();
  await A.close();
  await errorIs(B, 'closed', 40000).catch(() => {});
  const b3 = await st(B);
  metrics.lossDetectMs = (b3.marks.closed || Date.now()) - tClose;
  t.check('Abbruch: B meldet „abgebrochen“ samt „Neue Einladung“', b3.error === 'closed' && /abgebrochen/.test(b3.alert) && b3.peer === 'closed', `${b3.alert} · ${metrics.lossDetectMs} ms`);
  t.check('Abbruch: der Abgleich meldet onPause closed', b3.pauses.some((p) => p.reason === 'closed'));
  await shot(B, '4-abgebrochen.png');
  await B.page.click(btn('new'));
  await lobbyIs(B, ['waiting']);
  const invB2 = await readCode(B, 'invite');
  t.check('neue Einladung hat eine neue ID', invB2.split('-')[2] !== invB.split('-')[2]);
  const old = await codeError(B, 'answer', ansA, 'connect', 'mismatch');
  t.check('alte Antwort zur vorigen Einladung → „andere Einladung“', old.ok, old.a.text);
  const A2 = await player('A2', { role: 'guest' });
  await enter(A2, 'invite', invB2, 'join');
  const ansA2 = await readCode(A2, 'answer');
  const tNew = Date.now();
  await enter(B, 'answer', ansA2, 'connect');
  const [b4, a4] = await bothReady(B, A2);
  metrics.reconnect = { answerToReadyMs: b4.marks.ready - tNew };
  t.check('neuer Gast nach Abbruch: verbunden und abgeglichen', JSON.stringify(a4.head) === JSON.stringify(b4.head) && b4.sync.transfers === 1);
  t.check('neuer Gast übernimmt die freie Figur a', a4.ready[0].actorId === 'a' && b4.ready.at(-1).actorId === 'b');
  await exchange(B, A2, 'nach Abbruch');

  // ---------- 4 · falsche, fremde und vertauschte Codes ----------
  const C = await player('C', { role: 'host', checkpoint: world, actorId: 'a', timeouts: { lost: 3000 } });      // kurze Nachfrist für Teil 8
  const D = await player('D', { role: 'guest' });
  const invC = await readCode(C, 'invite');
  const cases = [
    ['kein Code', 'Hallo, das ist kein Code', 'foreign'],
    ['eigene Einladung ins Antwortfeld', invC, 'kind'],
    ['abgeschnittene Antwort', ansA2.slice(0, -20), 'broken'],
    ['Antwort zu einer anderen Einladung', ansB, 'mismatch'],
  ];
  for (const [label, code, want] of cases) {
    const r = await codeError(C, 'answer', code, 'connect', want);
    t.check(`Gastgeberin: ${label} → ${want} mit Meldung und „Neue Einladung“`, r.ok && r.s.lobby === 'waiting', `${r.s.error}: ${r.a.text}`);
    if (want === 'mismatch') await shot(C, '5-falsche-antwort.png');
  }
  const gcases = [
    ['fremder Code', 'SZ1-dAbCdEfGh=', 'foreign'],
    ['Antwort statt Einladung', ansB, 'kind'],
    ['Code einer anderen Fassung', invC.replace(/^GLIM\d+-/, 'GLIM99-'), 'version'],
  ];
  for (const [label, code, want] of gcases) {
    const r = await codeError(D, 'invite', code, 'join', want);
    t.check(`Gast: ${label} → ${want} mit Meldung und „Neuen Code einfügen“`, r.ok && r.s.lobby === 'idle', `${r.s.error}: ${r.a.text}`);
    if (want === 'version') await shot(D, '5-gast-fassung-code.png');
  }
  await D.page.click(btn('new'));
  await enter(D, 'invite', invC, 'join');
  const ansD = await readCode(D, 'answer');
  await enter(C, 'answer', ansD, 'connect');
  await bothReady(C, D);
  t.check('nach den Fehlversuchen gilt die Einladung weiter: C und D verbunden', (await st(C)).lobby === 'open' && (await st(D)).lobby === 'open');

  // ---------- 5 · dritte Verbindung ----------
  const E = await player('E', { role: 'guest', timeouts: { wait: 4000 } });
  await enter(E, 'invite', invC, 'join');
  const ansE = await readCode(E, 'answer');
  const third = await codeError(C, 'answer', ansE, 'connect', 'full');
  t.check('dritte Antwort bei der Gastgeberin → „schon zu zweit“', third.ok && /zu zweit/.test(third.a.text), third.a.text);
  const c5 = await st(C);
  t.check('dritte Antwort: bestehende Verbindung bleibt offen', c5.peer === 'open');
  await shot(C, '6-dritte-gastgeberin.png');
  await exchange(C, D, 'nach dritter Antwort');
  await errorIs(E, 'timeout', 10000).catch(() => {});
  const e5 = await st(E);
  t.check('dritter Gast: Meldung „Einladung schon vergeben“ samt „Neuen Code einfügen“', (await alertShown(E)).button === AGAIN.invite && e5.error === 'timeout' && /zwei Geräte/.test(e5.alert) && e5.peer === 'failed' && e5.failure?.step === 'answer', `${e5.failure?.step}: ${e5.alert}`);
  await shot(E, '6-dritter-gast.png');

  // ---------- 6 · unverträgliche Fassung ----------
  const F = await player('F', { role: 'host', checkpoint: world, actorId: 'a' });
  const newer = (await F.page.evaluate(() => window.lab.versions.protocol)) + 1;   // eine Fassung über der ausgelieferten
  const G = await player('G', { role: 'guest', versionsOverride: { protocol: newer } });
  await enter(G, 'invite', await readCode(F, 'invite'), 'join');
  await enter(F, 'answer', await readCode(G, 'answer'), 'connect');
  await errorIs(F, 'version');
  await errorIs(G, 'version');
  const f6 = await st(F);
  const g6 = await st(G);
  t.check('Fassung: F (älter) erhält Update-Hinweis für sich', /Aktualisiere Glimmertal im App Store/.test(f6.alert) && f6.pauses[0]?.update === 'self', f6.alert);
  t.check('Fassung: G (neuer) erfährt, dass die Mitspielerin aktualisieren muss', /Mitspielerin muss Glimmertal/.test(g6.alert) && g6.pauses[0]?.update === 'other', g6.alert);
  t.check('Fassung: kein Abgleich, keine Bereitschaft', !f6.ready.length && !g6.ready.length && f6.sync.transfers === 0);
  t.check('Fassung: „Neue Einladung“ und beim Gast „Neuen Code einfügen“ werden angeboten', (await alertShown(F)).button === AGAIN.answer && (await alertShown(G)).button === AGAIN.invite);
  await shot(F, '7-fassung-gastgeberin.png');
  await shot(G, '7-fassung-gast.png');

  // ---------- 7 · gescheiterter Aufbau: der Gast ist weg, bevor die Antwort eingelöst wird ----------
  const H = await player('H', { role: 'host', checkpoint: world, actorId: 'a', timeouts: { connect: 5000 } });
  const I = await player('I', { role: 'guest' });
  await enter(I, 'invite', await readCode(H, 'invite'), 'join');
  const ansI = await readCode(I, 'answer');
  await I.close();
  await enter(H, 'answer', ansI, 'connect');
  await errorIs(H, 'failed', 30000).catch(() => {});
  const h7 = await st(H);
  t.check('gescheiterter Aufbau: Meldung mit erreichtem Schritt samt „Neue Einladung“', h7.error === 'failed' && h7.peer === 'failed' && /Schritt:/.test(h7.alert), `${h7.failure?.step}: ${h7.alert}`);
  t.check('gescheiterter Aufbau: Einladungscode wird nicht mehr angezeigt', (await H.page.inputValue(area('invite'))) === '');
  await shot(H, '8-gescheitert.png');
  await H.page.click(btn('new'));
  await lobbyIs(H, ['waiting']);
  t.check('nach „Neue Einladung“ wartet die Lobby wieder', (await st(H)).peer === 'inviting');
  t.check('ein Fehlschlag: noch kein Rat zum Anschluss', !/Eure Anschlüsse/.test(h7.alert));
  // Falscher Code zählt nicht als Fehlschlag, der zweite gescheiterte Aufbau zeigt den Rat (Korrektur N6)
  await codeError(H, 'answer', ansI, 'connect', 'mismatch');
  const I2 = await player('I2', { role: 'guest' });
  await enter(I2, 'invite', await readCode(H, 'invite'), 'join');
  const ansI2 = await readCode(I2, 'answer');
  await I2.close();
  await enter(H, 'answer', ansI2, 'connect');
  await errorIs(H, 'failed', 30000).catch(() => {});
  const h7b = await st(H);
  t.check('zweiter Fehlschlag in derselben Lobby: Rat statt der allgemeinen Meldung', h7b.error === 'failed'
    && h7b.alert === 'Eure Anschlüsse lassen gerade keine direkte Verbindung zu. Das hilft oft: beide ins selbe WLAN, ein Gerät über den Hotspot des Handys, ein VPN ausschalten.', h7b.alert);
  await shot(H, '8-rat-zum-anschluss.png');
  // Abgelaufene Einladung nach zwei Fehlschlägen: die eigene Meldung bleibt
  const X = await player('X', { role: 'host', checkpoint: world, actorId: 'a', timeouts: { invite: 1500 } });
  for (const nr of [1, 2]) {
    await errorIs(X, 'expired', 15000).catch(() => {});
    const x = await st(X);
    t.check(`abgelaufene Einladung (${nr}) nennt den Ablauf, kein Rat zum Anschluss`, x.error === 'expired' && /abgelaufen/.test(x.alert), x.alert);
    if (nr === 1) { await X.page.click(btn('new')); await lobbyIs(X, ['waiting']); }
  }

  // ---------- 7b · letzte Minute, langer Aufbau, neuer Code aus dem Warten (Korrektur N1) ----------
  const K = await player('K', { role: 'host', checkpoint: world, actorId: 'a', timeouts: { invite: 63000, connect: 20000 } });
  const L = await player('L', { role: 'guest' });
  const invK = await readCode(K, 'invite');
  t.check('Restzeit unter zwei Minuten', (await leftOf(K)) === 'Gilt noch eine Minute.', await leftOf(K));
  await enter(L, 'invite', invK, 'join');
  const ansL = await readCode(L, 'answer');
  const last = await until(K, () => document.querySelector('.glim-lobby [data-until]')?.textContent === 'Gilt noch weniger als eine Minute.', 6000).then(() => true, () => false);
  t.check('Restzeit in der letzten Minute', last, await leftOf(K));
  t.check('wartender Gast: „Einfügen“ ist gesperrt, der laufende Code bleibt stehen', await L.page.isDisabled(btn('paste')));
  await L.page.click(btn('again'));
  await lobbyIs(L, ['idle']);
  t.check('Gast kann aus dem Warten heraus einen neuen Code einfügen', await L.page.evaluate((sel) => { const a = document.querySelector(sel); return !a.readOnly && a.value === '' && document.activeElement === a; }, area('invite')) && (await alertShown(L)).visible === false);
  await L.page.waitForTimeout(500);                        // die Gegenstelle gibt ihre Verbindung erst nach 250 ms ganz frei
  await enter(K, 'answer', ansL, 'connect');
  await lobbyIs(K, ['connecting']);
  // Im langen Aufbau noch einmal „Einfügen“: derselbe Code ändert nichts, eine andere Antwort bekommt ihren Grund (Korrektur N4)
  await pasteIn(K, ansL);
  await K.page.waitForTimeout(300);
  t.check('Aufbau: derselbe Code noch einmal bleibt ohne Meldung', (await alertShown(K)).visible === false && (await st(K)).lobby === 'connecting', (await alertShown(K)).text);
  t.check('Aufbau: zuerst „Verbindet …“, keine Restzeit mehr', (await st(K)).statusText === 'Verbindet …' && (await leftOf(K)) === null);
  const tSlow = Date.now();
  const slow = await until(K, () => /^Das dauert länger als sonst\. Lasst Glimmertal auf beiden Geräten offen und sichtbar\.$/.test(window.lab.status().statusText), 19000).then(() => true, () => false);
  t.check('Aufbau: nach 15 s sagt der Status, was hilft', slow && Date.now() - tSlow > 13000, `${Date.now() - tSlow} ms`);
  await shot(K, '9-langer-aufbau.png');

  // ---------- 7c · kein Weg ins Internet (Korrektur N6), mit einem örtlichen STUN-Dienst ----------
  const WARNING = 'Dieses Gerät hat keinen Weg ins Internet gefunden. So klappt es nur im selben WLAN. Prüfe die Verbindung oder schalte ein VPN aus.';
  const [silent, answering] = await Promise.all([stun({ mute: true }), stun()]);
  const M = await player('M', { role: 'host', checkpoint: world, actorId: 'a', iceServers: [{ urls: silent.url }] });
  const N = await player('N', { role: 'guest', iceServers: [{ urls: silent.url }] });
  await enter(N, 'invite', await readCode(M, 'invite'), 'join');
  const ansN = await readCode(N, 'answer');
  const [m7, n7] = [await st(M), await st(N)];
  t.check('STUN-Dienst stumm: beide warnen unter dem eigenen Code', silent.asked > 0 && m7.reach === 'local' && n7.reach === 'local' && m7.warning === WARNING && n7.warning === WARNING, m7.warning);
  await shot(M, '10-kein-weg-gastgeberin.png');
  await shot(N, '10-kein-weg-gast.png');
  await enter(M, 'answer', ansN, 'connect');
  await bothReady(M, N);
  const m7b = await st(M);
  t.check('trotz Warnung bleibt der Code nutzbar (selbes Netz), danach ist die Warnung weg', m7b.lobby === 'open' && m7b.warning === null);
  const O = await player('O', { role: 'host', checkpoint: world, actorId: 'a', iceServers: [{ urls: answering.url }] });
  await readCode(O, 'invite');
  const o7 = await st(O);
  t.check('STUN-Dienst antwortet: Weg ins Internet, keine Warnung', answering.asked > 0 && o7.reach === 'internet' && o7.warning === null, `${o7.reach}`);
  t.check('ohne iceServers: nie eine Warnung', s0.reach === null && s0.warning === null && h7.warning === null && (await st(K)).warning === null);
  silent.close();
  answering.close();

  // ---------- 8 · harter Verlust ohne pagehide (Absturz der Seite D): C bemerkt ihn über ICE ----------
  const cdp = await D.ctx.newCDPSession(D.page);
  const tCrash = Date.now();
  cdp.send('Page.crash').catch(() => {});                // kehrt nie zurück: die Seite ist weg
  await errorIs(C, 'closed', 40000).catch(() => {});
  const c8 = await st(C);
  metrics.hardLossDetectMs = (c8.marks.closed || Date.now()) - tCrash;
  t.check('harter Verlust: C meldet „abgebrochen“, Abgleich pausiert', c8.error === 'closed' && c8.peer === 'closed' && c8.pauses.some((p) => p.reason === 'closed'), `${metrics.hardLossDetectMs} ms`);
  D.logs.length = 0;                                       // Meldungen der absichtlich abgestürzten Seite zählen nicht

  // ---------- 9 · Lobby entfernen lässt den Peer offen ----------
  const disposed = await C.page.evaluate(async () => {
    const { mountLobby } = await import('../../../../../assets/js/os/store/apps/glimmer/ui/lobby.js');
    const { createPeer } = await import('../../../../../assets/js/os/store/apps/glimmer/net/peer.js');
    const box = document.createElement('div');
    document.body.append(box);
    const peer = createPeer({ iceServers: [] });
    const dispose = mountLobby(box, { peer, role: 'host' });
    await new Promise((r) => setTimeout(r, 300));
    dispose();
    dispose();
    const left = box.childElementCount;
    const state = peer.state;
    peer.close();
    peer.close();
    return { left, state, closed: peer.state };
  });
  t.check('Lobby entfernen: Ansicht weg, Peer bleibt in seinem Zustand; close() mehrfach', disposed.left === 0 && disposed.state === 'inviting' && disposed.closed === 'closed', JSON.stringify(disposed));
} catch (err) {
  t.check('Ablauf ohne Ausnahme', false, String(err?.stack || err).split('\n').slice(0, 4).join(' | '));
} finally {
  for (const p of opened) logs.push(...p.logs);
  for (const p of opened) await p.close();
  await closeAll(browser);
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/0d-n.mjs\nNode ${process.version}\n\n${t.lines.join('\n')}\n\nMesswerte: ${JSON.stringify(metrics)}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
