// 1I · Speicher unter Störung (Korrekturen S1, S3 bis S6). 1i-abnahme.mjs ruft datei in Teil 10, fluechtig in Teil 11, trennung, platz und
// fenster als 12, 13 und 14, einzeln läuft die Datei so (Teile wahlweise als Argumente):
//   GLIMMER_URL=http://127.0.0.1:8003 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/1i-speicher.mjs
// Teile:
//   datei     Eine Weltdatei, deren Welt es schon gibt: Tafel mit beiden Ständen, Kopie, Ersetzen. Gelöscht und neu geladen fragt das
//             Spiel, wer man ist, und die Figuren vertauschen sich nicht.
//             Spielt ein zweites Fenster weiter, während Löschfrage oder Tafel offen sind, fragen sie mit dem neuen Stand noch
//             einmal. Doppelklick und „Abbrechen“ während des Schreibens ändern nichts.
//   fluechtig Ein Gerät hat keinen Speicher (gesperrte Datenbank), einmal als Gast, einmal als Gastgeberin: „Gemeinsam sichern“
//             behauptet auf keinem Gerät „Auf beiden Geräten gesichert“, das Gerät ohne Speicher sagt es durchgehend.
//   trennung  Der Browser beendet die Datenbankverbindung mitten in der Partie: Die nächste Revision steht ohne Neuladen in der
//             Datenbank, die Weltliste ist vollständig. Lässt sich die Datenbank nicht öffnen, sagt es eine Tafel.
//   platz     Das Gerät hat keinen Platz mehr: Die Fehleranzeige steht in jeder von 50 Ablesungen, die Meldung kommt einmal, nach
//             der Freigabe folgt „Es wird wieder gesichert.“
//   fenster   Zwei Seiten desselben Profils: Die zweite kann die offene Welt weder öffnen noch löschen und sagt es, die erste sichert
//             weiter. Nach dem Schließen der ersten öffnet die zweite sie. Auch ein Gast bekommt den Grund genannt.
// Die Störung sitzt unter der App: `close` löst die Prüfung an der echten Verbindung aus, ein verweigertes Öffnen ersetzt sie
// durch eine Anfrage, die mit dem Fehler des Browsers scheitert. Bei vollem Speicher bricht jede Schreibtransaktion mit
// QuotaExceededError ab (die Quotenvorgabe von CDP greift bei IndexedDB nicht). Den Bestand liest sie über eine eigene Verbindung.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, closeAll, desktop, storeInstall, runDir, tally, sleep, answerFigure } from '../lib.mjs';

const WIN = '.win[data-app="glimmer"]';
const DB = 'fableos-glimmer';
const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const btn = (a) => `${WIN} .glim-lobby button[data-act="${a}"]`;
const panelBtn = (a) => `${WIN} .glim-panel button[data-act="${a}"]`;

/** Vor der Seite: offene Verbindungen merken, Öffnen verweigern, Schreiben am Kontingent scheitern lassen. */
const HOOKS = () => {
  const open = IDBFactory.prototype.open;
  const h = window.__db = { conns: [], opens: 0, refuse: null, full: false, raw: (name, v) => open.call(indexedDB, name, v) };
  IDBFactory.prototype.open = function (name, ...rest) {
    if (name !== 'fableos-glimmer') return open.call(this, name, ...rest);
    h.opens += 1;
    if (h.refuse) {
      const r = { error: new DOMException('Internal error opening backing store', h.refuse), result: null };
      setTimeout(() => r.onerror?.({ preventDefault() {} }));
      return r;
    }
    const r = open.call(this, name, ...rest);
    r.addEventListener('success', () => h.conns.push(r.result));
    return r;
  };
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (...a) {
    const r = put.apply(this, a);
    const t = this.transaction;
    if (h.full && t.db.name === 'fableos-glimmer' && !t.__voll) {
      t.__voll = true;
      Object.defineProperty(t, 'error', { value: new DOMException('Encountered full disk', 'QuotaExceededError') });
      queueMicrotask(() => { try { t.abort(); } catch { /* schon beendet */ } });
    }
    return r;
  };
  h.lose = () => { for (const d of h.conns.splice(0)) { d.close(); d.dispatchEvent(new Event('close')); } };
};

/** Vor der Seite: Die Datenbank ist gesperrt wie in einem privaten Fenster mit Sperre. */
export const BLOCK = () => {
  const open = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (name, ...rest) {
    if (name === 'fableos-glimmer') throw new DOMException('The user denied permission to access the database.', 'SecurityError');
    return open.call(this, name, ...rest);
  };
};

const ses = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const s = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session;
  return s ? new Function('s', 'arg', `return (${src})(s, arg)`)(s, a) : null;
}, [fn.toString(), arg]);
const stateIs = (p, want, timeout = 20000) => p.page.waitForFunction(([w, s]) => s.includes(document.querySelector(`${w} .glim`)?.dataset.state), [WIN, [].concat(want)], { timeout }).then(() => true, () => false);
const stateOf = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim`)?.dataset.state, WIN);
async function code(p, f) {
  await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area(f), { timeout: 20000 });
  return p.page.inputValue(area(f));
}
/** Zwei Kontexte, A legt eine Welt an, B tritt bei. name null: A hat keinen Speicher und öffnet eine Welt ohne Namen. → { A, B, ok, lobby } */
async function pair(browser, name, { a = HOOKS, b = null } = {}) {
  const [A, B] = [await openContext(browser, { tag: 'S1: ', init: a }), await openContext(browser, { tag: 'S2: ', init: b })];
  for (const p of [A, B]) { await desktop(p.page); await storeInstall(p.page); }
  await A.page.click(`${WIN} [data-way="open"]`);
  if (name !== null) {
    await A.page.fill(`${WIN} [data-field="world-name"]`, name);
    await A.page.click(`${WIN} [data-act="create"]`);
  }
  await B.page.click(`${WIN} [data-way="join"]`);
  const invite = await code(A, 'invite');
  const lobby = await Promise.all([A, B].map((p) => p.page.evaluate((w) => document.querySelector(`${w} .glim-lobby [data-unsaved]`)?.textContent ?? null, WIN)));
  await B.page.fill(area('invite'), invite);
  await B.page.click(btn('join'));
  await A.page.fill(area('answer'), await code(B, 'answer'));
  await A.page.click(btn('connect'));
  const ok = (await Promise.all([stateIs(A, 'playing'), stateIs(B, 'playing')])).every(Boolean);
  return { A, B, ok, lobby };
}
/** Eine Revision durch eine echte Aktion (Leiste umbelegen). */
const act = (p) => ses(p, (s) => { const d = s.play.debug; const bar = d.records().inventory[d.actorId].bar.slice(); bar.push(bar.shift()); return d.request('inventory.bar', { bar }); });
const rev = (p) => ses(p, (s) => s.play?.debug.rev() ?? null);
/** Letzte Revision und Zahl der Journaleinträge auf der Platte, an der App vorbei gelesen. */
const onDisk = (p) => p.page.evaluate(async (name) => {
  const ask = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const db = await ask(window.__db.raw(name));
  const t = db.transaction(['worlds', 'events']);
  const [worlds, events] = await Promise.all([ask(t.objectStore('worlds').getAll()), ask(t.objectStore('events').getAll())]);
  db.close();
  return { rev: worlds[0]?.rev ?? null, last: Math.max(...events.map((e) => e.rev), -1) };
}, DB);
/** Wartet, bis die Platte mindestens Revision n trägt. */
async function diskReaches(p, n, timeout = 6000) {
  const end = Date.now() + timeout;
  for (;;) { const d = await onDisk(p); if (d.rev >= n || Date.now() > end) return d; await sleep(100); }
}
const hud = (p) => p.page.evaluate((w) => {
  const e = document.querySelector(`${w} .glim-hud-save`);
  const s = document.querySelector(`${w} .glim-hud-status.is-on`);
  return { kind: e && !e.hidden ? e.dataset.state : 'aus', text: e && !e.hidden ? e.textContent : '', status: s?.textContent ?? '' };
}, WIN);
const says = (p, text, timeout = 6000) => p.page.waitForFunction(([w, x]) => document.querySelector(`${w} .glim-hud-status.is-on`)?.textContent === x, [WIN, text], { timeout }).then(() => true, () => false);
const panelText = (p) => p.page.evaluate((w) => { const b = document.querySelector(`${w} .glim-panel-box`); return b && { title: b.querySelector('h2')?.textContent, text: b.querySelector('p')?.textContent, acts: [...b.querySelectorAll('button')].map((x) => `${x.dataset.act}:${x.textContent}`) }; }, WIN);
const rows = (p) => p.page.waitForFunction((w) => { const x = document.querySelector(`${w} .glim-worlds`); return x && x.dataset.count !== ''; }, WIN, { timeout: 10000 })
  .then(() => p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-world b`)].map((b) => b.textContent), WIN), () => null);
const shot = async (p, dir, name) => { try { await p.page.screenshot({ path: path.join(dir, `${name}.jpg`), type: 'jpeg', quality: 78 }); } catch { /* Fenster weg */ } };
async function toMenu(p) {
  await p.page.keyboard.press('Escape');
  await p.page.click(panelBtn('menu'));
  return stateIs(p, 'menu');
}

const SILENT = { title: 'Der Speicher antwortet nicht', text: 'Glimmertal kommt gerade nicht an eure Welten. Sie sind nicht gelöscht. Lade die Seite neu, dann sind sie wieder da.', acts: ['reload:Seite neu laden', 'retry:Noch einmal versuchen'] };
const LOST = 'Glimmertal kommt nicht an seinen Speicher. Sichert gemeinsam auf dem anderen Gerät und lade dann diese Seite neu.';
const TOO_NEW = 'Eure Welten wurden mit einer neueren Fassung gespeichert. Aktualisiere Glimmertal im App Store, sie sind noch da.';
const j = (v) => JSON.stringify(v);

/** Erwartete Warnungen der Störungen: die Sitzung protokolliert jede. */
export const EXPECTED = [[/^S\db?: warning: \[glimmer\] (Speicher|Gemeinsam sichern (StoreError|NetError: Das andere Gerät konnte nicht sichern)|Welt (öffnen|aus Datei) StoreError)/, 'gestörter Speicher: die Sitzung meldet ihn als Warnung']];

/** Merkt sich ab jetzt jeden Text der Sicherungsanzeige und jede Meldung. → window.__seen = { hud: […], said: […] } */
const listen = (p) => p.page.evaluate((w) => {
  const seen = window.__seen = { hud: [], said: [] };
  const look = () => {
    const e = document.querySelector(`${w} .glim-hud-save`);
    const s = document.querySelector(`${w} .glim-hud-status.is-on`)?.textContent;
    const text = e && !e.hidden ? `${e.dataset.state}: ${e.textContent}` : 'aus';
    if (seen.hud.at(-1) !== text) seen.hud.push(text);
    if (s && seen.said.at(-1) !== s) seen.said.push(s);
  };
  look();
  new MutationObserver(look).observe(document.querySelector(w), { subtree: true, childList: true, characterData: true, attributes: true });
}, WIN);
const heard = (p) => p.page.evaluate(() => window.__seen);

const DARK = 'Der Browser hat die Grafik angehalten.';
/** Nimmt der Partie die Grafik, falls sie noch da ist. → Text der Tafel „Das Bild ist weg“ oder null */
async function dark(p) {
  await ses(p, (s) => { window.__gl ??= s.play.debug.stage.canvas.getContext('webgl2').getExtension('WEBGL_lose_context'); if (!document.querySelector('.glim-panel.graphics')) window.__gl.loseContext(); });
  const box = `${WIN} .glim-panel.graphics p`;
  await p.page.waitForSelector(box, { timeout: 8000 }).catch(() => {});
  return p.page.evaluate((s) => document.querySelector(s)?.textContent ?? null, box);
}
const light = async (p) => { await p.page.evaluate(() => window.__gl.restoreContext()); await p.page.waitForSelector(`${WIN} .glim-panel.graphics`, { state: 'detached', timeout: 8000 }); };

export async function fluechtig(browser, t, dir) {
  const NONE = 'none: Wird hier nicht gesichert';
  const HERE = 'Nur auf deinem Gerät gesichert. Das andere Gerät kann hier nichts speichern.';
  const GUEST = 'Dieses Gerät kann nichts speichern. Der Stand bleibt nur auf dem anderen Gerät.';
  const HOST = 'Dieses Gerät kann nichts speichern. Lass deine Mitspielerin einladen, wenn ihr die Welt behalten wollt.';
  const LOBBY = 'Dieser Browser speichert nichts. Du kannst mitspielen, die Welt bleibt aber nur auf dem anderen Gerät. Im privaten Modus hilft ein normales Fenster.';
  const never = (s) => ![...s.hud, ...s.said].some((x) => /Auf beiden Geräten gesichert/.test(x));
  const confirmed = (p) => ses(p, (s) => s.library().then((l) => l.list()).then((l) => l.map((w) => !!w.confirmed)));
  const logs = [];

  // Der Gast hat keinen Speicher
  const g = await pair(browser, 'Hof mit Gast', { b: BLOCK });
  t.check('Gast ohne Speicher: die Lobby sagt es vor dem Beitritt, nur dort', g.ok && g.lobby[1] === LOBBY && g.lobby[0] === null, j(g.lobby));
  for (const p of [g.A, g.B]) await listen(p);
  t.check('Gastgeberin sichert gemeinsam: Es gelingt nicht auf beiden, sie erfährt den Grund', (await ses(g.A, (s) => s.saveTogether())) === false && await says(g.A, HERE) && (await hud(g.A)).kind === 'local', j(await hud(g.A)));
  t.check('der Gast erfährt, dass der Stand nur auf dem anderen Gerät bleibt', await says(g.B, GUEST), j(await hud(g.B)));
  await shot(g.B, dir, '11-gast-ohne-speicher');
  await sleep(400);
  await ses(g.B, (s) => s.askSave());
  await g.A.page.waitForFunction((x) => window.__seen.said.filter((y) => y === x).length > 0, HERE, { timeout: 6000 }).catch(() => {});
  await act(g.A);
  await sleep(2600);
  const [ga, gb] = [await heard(g.A), await heard(g.B)];
  t.check('auf keinem Gerät stand je „Auf beiden Geräten gesichert“', never(ga) && never(gb), j({ A: ga, B: gb }));
  t.check('die Anzeige des Gasts sagte durchgehend „Wird hier nicht gesichert“', j(gb.hud) === j([NONE]), j(gb.hud));
  await toMenu(g.A);
  await rows(g.A);
  const where = await g.A.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-world [data-where]`)].map((x) => x.textContent), WIN);
  t.check('die Weltliste nennt die Welt „nur auf diesem Gerät“', j(where) === j(['nur auf diesem Gerät']) && j(await confirmed(g.A)) === '[false]', j(where));
  for (const p of [g.A, g.B]) { logs.push(...p.logs); await p.close(); }

  // Die Gastgeberin hat keinen Speicher
  const h = await pair(browser, null, { a: BLOCK });
  t.check('Gastgeberin ohne Speicher: beide spielen, der Gast mit Speicher bekommt keinen Hinweis', h.ok && h.lobby.every((x) => x === null), j(h.lobby));
  for (const p of [h.A, h.B]) await listen(p);
  t.check('sie sichert gemeinsam: Es bleibt aus, sie erfährt, wer einladen sollte', (await ses(h.A, (s) => s.saveTogether())) === false && await says(h.A, HOST), j(await hud(h.A)));
  await shot(h.A, dir, '11-gastgeberin-ohne-speicher');
  await ses(h.B, (s) => s.askSave());
  t.check('bittet der Gast sie darum, erfährt er, dass sie nichts speichern kann', await says(h.B, 'Das andere Gerät kann nichts speichern. Der Stand bleibt nur auf deinem Gerät.'), j(await hud(h.B)));
  await act(h.B);
  await sleep(2600);
  const [ha, hb] = [await heard(h.A), await heard(h.B)];
  t.check('auf keinem Gerät stand je „Auf beiden Geräten gesichert“', never(ha) && never(hb), j({ A: ha, B: hb }));
  t.check('ihre Anzeige sagte durchgehend „Wird hier nicht gesichert“', j(ha.hud) === j([NONE]), j(ha.hud));
  t.check('der Gast hat die Welt, aber nicht als gemeinsam gesichert', j(await confirmed(h.B)) === '[false]');

  // „Das Bild ist weg“ verspricht das Sichern nur, wo es geht (D9)
  t.check('„Das Bild ist weg“: Die Gastgeberin ohne Speicher erfährt, wo ihr Stand bleibt', await dark(h.A) === `${DARK} Dieses Gerät kann nichts speichern. Euer Stand bleibt auf dem anderen Gerät: Lade die Seite neu und lass dich von dort einladen.`, await dark(h.A));
  await shot(h.A, dir, '11-bild-weg-ohne-speicher');
  t.check('… und der Gast mit Speicher, dass gesichert wird', await dark(h.B) === `${DARK} Euer Stand wird gesichert, bevor die Seite neu lädt.`, await dark(h.B));
  for (const p of [h.A, h.B]) await light(p);

  // Der Gast geht, spielt dieselbe Welt in einem anderen Fenster weiter und kommt in die noch offene Sitzung zurück
  await toMenu(h.B);
  await rows(h.B);
  const own = await ses(h.B, async (s) => {
    const l = await s.library(), [w] = await l.list(), store = await l.open(w.worldId), cp = await store.exportState(), actor = store.actorId();
    const head = await store.put({ ...cp, rev: 42, clock: { ...cp.clock, tick: cp.clock.tick + 5000 } });
    await store.close();
    return { ...head, actor };
  });
  await stateIs(h.A, 'paused');
  await h.A.page.click(panelBtn('again'));
  await h.B.page.click(`${WIN} [data-way="join"]`);
  await h.B.page.fill(area('invite'), await code(h.A, 'invite'));
  await h.B.page.click(btn('join'));
  await h.A.page.fill(area('answer'), await code(h.B, 'answer'));
  await h.A.page.click(btn('connect'));
  const back = (await Promise.all([stateIs(h.A, 'playing'), stateIs(h.B, 'playing')])).every(Boolean);
  const told = await says(h.B, 'Auf diesem Gerät lag ein anderer Stand dieser Welt. Er ist nicht verloren: Im Startmenü heißt er „Glimmertal (Kopie)“.');
  await shot(h.B, dir, '11-eigener-stand-als-kopie');
  const list = await ses(h.B, async (s) => (await (await s.library()).list()).map((w) => ({ id: w.worldId, name: w.name, rev: w.rev, actor: w.actorId })));
  const copy = list.find((w) => w.id !== own.worldId);
  t.check('kommt der Gast mit einem neueren Stand zurück, bleibt seiner als Kopie liegen', back && list.length === 2 && copy?.rev === 42 && copy.actor === own.actor && list.find((w) => w.id === own.worldId).rev < 42, j({ own, list }));
  t.check('und das Spiel sagt es ihm', told, j(await hud(h.B)));
  // Noch einmal dasselbe ohne eigenes Weiterspielen: Der Stand der Gastgeberin kommt nach dem eigenen, nichts wird kopiert
  await toMenu(h.B);
  await rows(h.B);
  await stateIs(h.A, 'paused');
  await h.A.page.click(panelBtn('again'));
  await h.B.page.click(`${WIN} [data-way="join"]`);
  await h.B.page.fill(area('invite'), await code(h.A, 'invite'));
  await h.B.page.click(btn('join'));
  await h.A.page.fill(area('answer'), await code(h.B, 'answer'));
  await h.A.page.click(btn('connect'));
  const again = (await Promise.all([stateIs(h.A, 'playing'), stateIs(h.B, 'playing')])).every(Boolean);
  t.check('ein gewöhnliches Zurückkommen legt keine weitere Kopie an', again && (await ses(h.B, async (s) => (await (await s.library()).list()).length)) === 2);
  for (const p of [h.A, h.B]) { logs.push(...p.logs); await p.close(); }

  // Kein Gerät hat Speicher
  const n = await pair(browser, null, { a: BLOCK, b: BLOCK });
  t.check('„Das Bild ist weg“, wenn kein Gerät speichert: Beide erfahren, was das Neuladen kostet', n.ok
    && await dark(n.A) === `${DARK} Keines eurer Geräte kann etwas speichern. Beim Neuladen geht eure Welt verloren.`
    && await dark(n.B) === `${DARK} Keines eurer Geräte kann etwas speichern. Eure Welt bleibt nur, solange sie auf dem anderen Gerät offen ist.`, j([await dark(n.A), await dark(n.B)]));
  for (const p of [n.A, n.B]) { logs.push(...p.logs); await p.close(); }
  return logs;
}

export async function trennung(browser, t, dir) {
  const { A, B, ok } = await pair(browser, 'Hof am Kabel');
  t.check('zwei Geräte spielen eine neue Welt', ok);
  await act(A);
  const r0 = await rev(A);
  const d0 = await diskReaches(A, r0);
  t.check('vor der Trennung steht die Revision auf der Platte', d0.rev >= r0, `Spiel ${r0}, Platte ${d0.rev}`);

  const opens = await A.page.evaluate(() => { window.__db.lose(); return window.__db.opens; });
  await act(A);
  const r1 = await rev(A);
  const d1 = await diskReaches(A, r1);
  t.check('nach `close` mitten in der Partie steht die nächste Revision ohne Neuladen auf der Platte', r1 > r0 && d1.rev >= r1 && d1.last === d1.rev, `Spiel ${r1}, Platte ${d1.rev}, Journal bis ${d1.last}`);
  t.check('dafür hat Glimmertal genau einmal neu geöffnet, ohne Fehleranzeige', (await A.page.evaluate(() => window.__db.opens)) === opens + 1 && (await hud(A)).kind !== 'error', j(await hud(A)));

  // Das erneute Öffnen scheitert: Die Partie sagt, was zu tun ist, und heilt, sobald es wieder geht.
  await A.page.evaluate(() => { window.__db.refuse = 'UnknownError'; window.__db.lose(); });
  await act(A);
  t.check('lässt sich die Datenbank nicht öffnen, nennt die Partie den Ausweg', await says(A, LOST), (await hud(A)).status);
  await sleep(400);
  await shot(A, dir, '12-speicher-getrennt-Partie');
  await A.page.evaluate(() => { window.__db.refuse = null; });
  await act(A);
  const r2 = await rev(A);
  const d2 = await diskReaches(A, r2);
  t.check('geht es wieder, stehen auch die Revisionen dazwischen auf der Platte', d2.rev >= r2 && d2.last === d2.rev, `Spiel ${r2}, Platte ${d2.rev}`);

  await toMenu(A);
  t.check('die Weltliste ist vollständig', j(await rows(A)) === j(['Hof am Kabel']), j(await rows(A)));

  // Weltliste ohne Datenbank: Tafel statt flüchtiger Welt
  const again = async () => { await A.page.click(`${WIN} [data-way="join"]`); await stateIs(A, 'lobby'); await A.page.click(btn('back')); await stateIs(A, 'menu'); };
  await A.page.evaluate(() => { window.__db.refuse = 'UnknownError'; window.__db.lose(); });
  await again();
  const seen = await A.page.waitForSelector(panelBtn('retry'), { timeout: 8000 }).then(() => panelText(A), () => null);
  t.check('antwortet der Speicher im Startmenü nicht, erscheint die Tafel, keine flüchtige Welt', j(seen) === j(SILENT) && !(await A.page.$(`${WIN} [data-way]`)), j(seen));
  await shot(A, dir, '12-speicher-antwortet-nicht');
  await A.page.click(panelBtn('retry'));
  await sleep(400);
  t.check('„Noch einmal versuchen“ ohne Erfolg zeigt die Tafel wieder', j(await panelText(A)) === j(SILENT));
  await A.page.evaluate(() => { window.__db.refuse = null; });
  await A.page.click(panelBtn('retry'));
  t.check('„Noch einmal versuchen“ mit Erfolg zeigt alle Welten', j(await rows(A)) === j(['Hof am Kabel']));

  // Ein anderes Fenster hebt die Datenbank an
  await A.page.evaluate((name) => new Promise((res, rej) => { const r = window.__db.raw(name, 99); r.onsuccess = () => { r.result.close(); res(); }; r.onerror = () => rej(r.error); }), DB);
  await again();
  const newer = await A.page.waitForSelector(panelBtn('reload'), { timeout: 8000 }).then(() => panelText(A), () => null);
  t.check('sind die Welten mit einer neueren Fassung gespeichert, rät die Tafel zum Aktualisieren', newer?.text === TOO_NEW, j(newer));
  await shot(A, dir, '12-speicher-neuer');
  const [loaded] = await Promise.all([A.page.waitForEvent('load', { timeout: 15000 }).then(() => true, () => false), A.page.click(panelBtn('reload'))]);
  t.check('„Seite neu laden“ lädt die Seite', loaded);

  // Schon das erste Öffnen scheitert: auch der Beitritt weicht nicht auf einen flüchtigen Speicher aus
  const N = await openContext(browser, { tag: 'S3: ', init: `(${HOOKS})(); window.__db.refuse = 'UnknownError';` });
  await desktop(N.page);
  await storeInstall(N.page);
  await N.page.waitForSelector(panelBtn('retry'), { timeout: 8000 }).catch(() => {});
  await ses(N, (s) => s.joinWorld());
  t.check('scheitert schon das erste Öffnen, bleibt es bei der Tafel, auch beim Beitreten', j(await panelText(N)) === j(SILENT) && (await stateOf(N)) === 'menu');
  await N.page.evaluate(() => { window.__db.refuse = null; });
  await N.page.click(panelBtn('retry'));
  t.check('danach öffnet das gewöhnliche Startmenü', j(await rows(N)) === '[]' && !!(await N.page.$(`${WIN} [data-way="join"]`)));
  const logs = [A, B, N].flatMap((p) => p.logs);
  for (const p of [A, B, N]) await p.close();
  return logs;
}

export async function platz(browser, t, dir) {
  const FULL = 'Auf diesem Gerät ist kein Platz mehr, hier wird nichts gesichert. Macht Platz auf dem Gerät oder löscht im Startmenü alte Welten.';
  const { A, B, ok } = await pair(browser, 'Voller Hof');
  t.check('zwei Geräte spielen eine neue Welt', ok);
  await act(A);
  const before = await diskReaches(A, await rev(A));
  await ses(A, (s) => { const p = s.play; const say = p.notify; window.__said = []; p.notify = (x) => { window.__said.push(x); say(x); }; });
  const said = () => A.page.evaluate(() => window.__said);
  await A.page.evaluate(() => { window.__db.full = true; });
  await act(A);
  const shown = await says(A, FULL);
  await sleep(400);
  await shot(A, dir, '13-kein-platz');
  const seen = {};
  for (let i = 0; i < 50; i += 1) {
    if (i % 5 === 0) await act(A);
    const h = await hud(A);
    seen[`${h.kind}: ${h.text}`] = (seen[`${h.kind}: ${h.text}`] || 0) + 1;
    await sleep(200);
  }
  t.check('der Fehler steht in jeder von 50 Ablesungen da und nennt den Grund', seen['error: Kein Platz zum Sichern'] === 50, j(seen));
  t.check('die Meldung kommt genau einmal', shown && j(await said()) === j([FULL]), j(await said()));
  const still = await onDisk(A);
  t.check('nichts Halbes auf der Platte', still.rev === before.rev && still.last === before.last, `Platte ${still.rev}, Spiel ${await rev(A)}`);
  t.check('„Das Bild ist weg“ verspricht hier kein Sichern', await dark(A) === `${DARK} Dieses Gerät kann gerade nichts speichern. Euer Stand bleibt auf dem anderen Gerät: Lade die Seite neu und lass dich von dort einladen.`, await dark(A));
  await light(A);
  t.check('„Gemeinsam sichern“ behauptet nichts und nennt denselben Grund', (await ses(A, (s) => s.saveTogether())) === false && (await hud(A)).kind === 'error' && (await said()).at(-1) === FULL, j(await hud(A)));
  await A.page.evaluate(() => { window.__db.full = false; window.__said.length = 0; });
  await act(A);
  const r = await rev(A);
  const after = await diskReaches(A, r);
  const calm = await A.page.waitForFunction((w) => document.querySelector(`${w} .glim-hud-save`)?.dataset.state === 'local', WIN, { timeout: 6000 }).then(() => true, () => false);
  t.check('nach der Freigabe steht alles auf der Platte', after.rev >= r && after.last === after.rev, `Spiel ${r}, Platte ${after.rev}`);
  t.check('… die Anzeige wechselt auf „Auf diesem Gerät gesichert“, die Partie sagt einmal „Es wird wieder gesichert.“', calm && j(await said()) === j(['Es wird wieder gesichert.']), `${j(await hud(A))} · ${j(await said())}`);
  await act(A);
  await sleep(300);
  t.check('danach gilt wieder die gewöhnliche Anzeige', (await hud(A)).kind === 'aus');
  t.check('„Gemeinsam sichern“ gelingt', (await ses(A, (s) => s.saveTogether())) === true);
  const logs = [A, B].flatMap((p) => p.logs);
  for (const p of [A, B]) await p.close();
  return logs;
}

/** Eine weitere Seite im Profil eines Geräts, Glimmertal ist dort schon installiert. */
async function secondPage(p, tag) {
  const page = await p.ctx.newPage();
  const q = { ctx: p.ctx, page, logs: [], close: () => page.close().catch(() => {}) };
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) q.logs.push(`${tag}${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => q.logs.push(`${tag}pageerror: ${e.message}`));
  await desktop(page);
  await storeInstall(page);
  await rows(q);
  return q;
}
const OPEN = 'Diese Welt ist gerade in einem anderen Fenster offen. Spielt dort weiter oder schließt es, dann könnt ihr sie hier öffnen.';
const GONE = 'Diese Welt wurde auf diesem Gerät gelöscht. Hier wird nichts mehr gesichert. Lass dich von deiner Mitspielerin einladen, dann kommt sie zurück.';
const note = (p, text) => p.page.waitForFunction(([w, x]) => document.querySelector(`${w} .glim-start-note`)?.textContent === x, [WIN, text], { timeout: 6000 }).then(() => true, () => false);
const noteText = (p) => p.page.textContent(`${WIN} .glim-start-note`);

export async function fenster(browser, t, dir) {
  const { A, B, ok } = await pair(browser, 'Hof mit zwei Fenstern');
  t.check('zwei Geräte spielen eine neue Welt', ok);
  await act(A);
  await diskReaches(A, await rev(A));
  const A2 = await secondPage(A, 'S1b: ');
  t.check('das zweite Fenster desselben Profils zeigt die Welt in der Liste', j(await rows(A2)) === j(['Hof mit zwei Fenstern']));
  await A2.page.click(`${WIN} [data-act="open-world"]`);
  t.check('„Öffnen“ sagt dort, dass sie schon offen ist, und bleibt im Startmenü', await note(A2, OPEN) && (await stateOf(A2)) === 'menu', await noteText(A2));
  await shot(A2, dir, '14-zweites-fenster');
  await A2.page.evaluate((w) => { document.querySelector(`${w} .glim-start-note`).textContent = ''; }, WIN);
  await A2.page.click(`${WIN} [data-act="remove-world"]`);
  await A2.page.click(`${WIN} [data-act="remove-yes"]`);
  await A2.page.waitForFunction((w) => !document.querySelector(`${w} [data-act="remove-yes"]`), WIN, { timeout: 6000 }).catch(() => {});
  t.check('„Löschen“ auch, und die Welt bleibt', await note(A2, OPEN) && j(await rows(A2)) === j(['Hof mit zwei Fenstern']) && (await onDisk(A)).rev !== null, j(await rows(A2)));
  const text = await saveFile(A2, (await shelf(A2))[0].worldId);
  t.check('„Datei“ geht weiter, es liest nur', text.startsWith('{"type":"glimmertal.world"'));
  await loadFile(A2, text);
  await A2.page.click(panelBtn('replace'));
  t.check('„Ersetzen“ aus dieser Datei lehnt mit demselben Satz ab', await note(A2, OPEN) && j(await rows(A2)) === j(['Hof mit zwei Fenstern']), await noteText(A2));
  await act(A);
  const r = await rev(A);
  const d = await diskReaches(A, r);
  t.check('das erste Fenster sichert ohne Unterbrechung weiter, auch gemeinsam', d.rev >= r && (await hud(A)).kind !== 'error' && (await ses(A, (s) => s.saveTogether())) === true, `Spiel ${r}, Platte ${d.rev}, ${j(await hud(A))}`);

  // Zum Startmenü und sofort wieder öffnen: die eigene Sperre wird gerade frei
  await toMenu(A);
  await A.page.click(`${WIN} [data-act="open-world"]`);
  t.check('„Zum Startmenü“ und sofort „Öffnen“ gelingt im selben Fenster', await stateIs(A, 'lobby', 8000));

  // Gast mit zwei Fenstern: Das eine hält die Welt, das andere will ihr beitreten
  await stateIs(B, 'paused');
  const B2 = await secondPage(B, 'S2b: ');
  await B2.page.click(`${WIN} [data-way="join"]`);
  await B2.page.fill(area('invite'), await code(A, 'invite'));
  await B2.page.click(btn('join'));
  await A.page.fill(area('answer'), await code(B2, 'answer'));
  await A.page.click(btn('connect'));
  const told = await B2.page.waitForFunction(([w, x]) => document.querySelector(`${w} .glim-lobby-alert p`)?.textContent === x, [WIN, OPEN], { timeout: 15000 }).then(() => true, () => false);
  t.check('hält ein anderes Fenster des Gasts die Welt, nennt die Lobby denselben Grund', told, await B2.page.textContent(`${WIN} .glim-lobby-alert p`).catch(() => ''));
  await shot(B2, dir, '14-gast-zweites-fenster');

  // Nach dem Schließen des ersten Fensters öffnet das zweite
  await A.page.close();
  await sleep(300);
  await A2.page.click(`${WIN} [data-act="open-world"]`);
  t.check('nach dem Schließen des ersten Fensters öffnet das zweite die Welt', await stateIs(A2, 'lobby', 8000), await stateOf(A2));

  // Websitedaten im laufenden Spiel gelöscht: Der Satz nennt den Verlust, kein anderes Fenster
  await B.page.close();
  await sleep(300);
  await B2.page.click(btn('new'));
  const invite = await code(A2, 'invite');
  await B2.page.fill(area('invite'), invite);
  await B2.page.click(btn('join'));
  await A2.page.fill(area('answer'), await code(B2, 'answer'));
  await A2.page.click(btn('connect'));
  t.check('beide spielen in ihren zweiten Fenstern weiter', (await Promise.all([stateIs(A2, 'playing'), stateIs(B2, 'playing')])).every(Boolean));
  await A2.page.evaluate(async (name) => {
    const ask = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const db = await ask(window.__db.raw(name));
    const tx = db.transaction(['worlds', 'snapshots', 'events'], 'readwrite');
    await Promise.all(['worlds', 'snapshots', 'events'].map((s) => ask(tx.objectStore(s).clear())));
    db.close();
  }, DB);
  await act(A2);
  t.check('sind die Daten der Welt weg, sagt die Partie genau das', await says(A2, GONE), (await hud(A2)).status);
  const logs = [A, B, A2, B2].flatMap((p) => p.logs);
  for (const p of [A, B]) await p.close();
  return logs;
}

/** „Datei“ in der Weltliste drücken und den Text lesen. */
async function saveFile(p, id) {
  const [dl] = await Promise.all([p.page.waitForEvent('download', { timeout: 10000 }), p.page.click(`${WIN} [data-world="${id}"] [data-act="export-world"]`)]);
  return fs.readFileSync(await dl.path(), 'utf8');
}
/** Fester Zeitpunkt der Prüfdatei, wie ihn das Betriebssystem meldet. */
const FILE_DATE = new Date(2026, 11, 20, 18, 2);
async function loadFile(p, text) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'glimmer-datei-')), 'hof.glimmertal.world');
  fs.writeFileSync(file, text);
  fs.utimesSync(file, FILE_DATE, FILE_DATE);
  await p.page.setInputFiles(`${WIN} [data-field="world-file"]`, file);
}
const shelf = (p) => ses(p, (s) => s.library().then((l) => l.list()).then((l) => l.map(({ worldId, name, rev, actorId }) => ({ worldId, name, rev, actorId }))));
const slotOf = (p) => ses(p, (s) => { const d = s.play.debug; return d.sim.readState().actors[d.actorId].slot; });
/** Beide im Startmenü: host öffnet die Welt (figure = Platz, falls gefragt wird), guest tritt bei. → { ok, asked } */
async function meet(host, guest, id, figure = 1) {
  await rows(host);
  await host.page.click(`${WIN} [data-world="${id}"] [data-act="open-world"]`);
  const asked = await answerFigure(host.page, figure);
  await guest.page.click(`${WIN} [data-way="join"]`);
  await guest.page.fill(area('invite'), await code(host, 'invite'));
  await guest.page.click(btn('join'));
  await host.page.fill(area('answer'), await code(guest, 'answer'));
  await host.page.click(btn('connect'));
  return { asked, ok: (await Promise.all([stateIs(host, 'playing'), stateIs(guest, 'playing')])).every(Boolean) };
}
async function bothToMenu(p, other) {
  await toMenu(p);
  await stateIs(other, 'paused');
  await other.page.click(panelBtn('menu'));
  await rows(p);
  await rows(other);
}

/** Zweites Fenster desselben Profils: Die Welt rückt um n Revisionen vor, confirm bestätigt den Stand als gemeinsam gesichert. */
const advance = (p, id, n, confirm = false) => ses(p, async (s, o) => {
  const store = await (await s.library()).open(o.id);
  const cp = await store.exportState();
  cp.rev += o.n;
  const head = await store.put(cp);
  if (o.confirm) await store.confirm(head);
  await store.close();
  return head.rev;
}, { id, n, confirm });

/** Löschfrage und Tafel in Fenster A, während ein zweites Fenster dieselbe Welt weiterspielt. */
async function veraltet(A, t, dir, id, askedPanel) {
  const LATER = 'Auf dem anderen Gerät liegt nur ein älterer Stand. Was danach kam, gibt es nur hier.';
  const BOTH = 'Die Welt verschwindet nur von diesem Gerät. Beim letzten Sichern lag sie auch auf dem anderen.';
  const W2 = await secondPage(A, 'S1c: ');
  const revOf = async () => (await shelf(W2)).find((w) => w.worldId === id)?.rev ?? null;
  const row = `${WIN} [data-world="${id}"]`;
  const question = () => A.page.evaluate((r) => { const e = document.querySelector(r); return { text: e?.querySelector('small')?.textContent, file: !!e?.querySelector('[data-act="remove-first-export"]') }; }, row);
  const asks = (text) => A.page.waitForFunction(([r, x]) => { const e = document.querySelector(r); return e?.querySelector('[data-act="remove-yes"]') && e.querySelector('small').textContent === x; }, [row, text], { timeout: 6000 }).then(() => true, () => false);
  const relist = async () => { await A.page.click(`${WIN} [data-way="join"]`); await A.page.click(btn('back')); await rows(A); };

  await advance(W2, id, 1, true);
  await relist();
  const listed = await A.page.textContent(`${row} [data-where]`);
  const r1 = await advance(W2, id, 50);
  await A.page.click(`${row} [data-act="remove-world"]`);
  t.check('die Löschfrage nennt den Stand auf der Platte, nicht den der alten Liste', await asks(LATER) && listed === 'auf beiden Geräten gesichert' && (await question()).file, `${listed} → ${j(await question())}`);
  await A.page.click(`${row} [data-act="remove-no"]`);

  await advance(W2, id, 1, true);
  await A.page.click(`${row} [data-act="remove-world"]`);
  const calm = await asks(BOTH);
  const r2 = await advance(W2, id, 5);
  await A.page.click(`${row} [data-act="remove-yes"]`);
  const again = await asks(LATER);
  await A.page.click(`${row} [data-act="remove-yes"]`);                       // zweiter Klick eines Doppelklicks
  await sleep(300);
  t.check('ändert er sich, solange sie offen ist, löscht „Löschen“ nichts und die Frage kommt mit dem neuen Text wieder', calm && again && (await question()).file && (await revOf()) === r2 && r2 > r1, `${j(await question())}, Platte ${await revOf()}, erwartet ${r2}`);
  const why = await A.page.evaluate((r) => {
    const e = document.querySelector(r);
    const box = e.closest('.glim-start-menu').getBoundingClientRect();
    const seen = [...e.querySelectorAll('b, small, button')].every((x) => { const b = x.getBoundingClientRect(); return b.top >= box.top - 1 && b.bottom <= box.bottom + 1; });
    return { text: e.querySelector('[data-field="renewed"]')?.textContent ?? '', seen };
  }, row);
  t.check('… sagt, warum, und steht ganz im Blick', /in einem anderen Fenster geändert/.test(why.text) && why.seen, j(why));
  await shot(A, dir, '10-loeschfrage-neuer-stand');
  await A.page.click(`${row} [data-act="remove-no"]`);

  // „Ersetzen“: Die Tafel zeigt gleiche Stände, dann spielt das andere Fenster weiter
  const same = await saveFile(A, id);
  const older = 'Die Datei ist älter. Beim Ersetzen verliert dieses Gerät, was danach kam.';
  const first = await askedPanel(same);
  const r3 = await advance(W2, id, 30);
  await A.page.click(panelBtn('replace'));
  await A.page.waitForFunction(([w, x]) => [...document.querySelectorAll(`${w} .glim-panel p`)].some((p) => p.textContent === x), [WIN, older], { timeout: 6000 }).catch(() => {});
  await A.page.click(panelBtn('replace'));                                     // zweiter Klick eines Doppelklicks
  await sleep(300);
  const next = await panelTexts(A);
  t.check('„Ersetzen“ überschreibt keinen Stand, den die Tafel nicht gezeigt hat: Sie fragt mit den neuen Angaben noch einmal', !first.text.includes(older) && next?.text.includes(older) && /in einem anderen Fenster geändert/.test(next.text[0]) && (await revOf()) === r3, `${j(next)}, Platte ${await revOf()}, erwartet ${r3}`);
  await shot(A, dir, '10-ersetzen-neuer-stand');
  await sleep(700);
  await A.page.click(panelBtn('replace'));
  t.check('… danach ersetzt es', await note(A, '„Unser Hof“ ist geladen.') && (await revOf()) === r2, `Platte ${await revOf()}, Datei ${r2}`);

  // Inzwischen gelöscht: nichts mehr zu ersetzen, die Datei lädt wie eine neue Welt
  await rows(A);
  await askedPanel(same);
  await ses(W2, (s, x) => s.library().then((l) => l.remove(x)), id);
  await A.page.click(panelBtn('replace'));
  t.check('hat das andere Fenster die Welt gelöscht, lädt „Ersetzen“ sie aus der Datei', await note(A, '„Unser Hof“ ist geladen.') && (await revOf()) === r2, `Platte ${await revOf()}`);
  await rows(A);
  await W2.close();
  return W2.logs;
}
const panelTexts = (p) => p.page.evaluate((w) => { const b = document.querySelector(`${w} .glim-panel-box`); return b && { title: b.querySelector('h2').textContent, text: [...b.querySelectorAll('p')].map((x) => x.textContent), acts: [...b.querySelectorAll('button')].map((x) => `${x.className}:${x.textContent}`) }; }, WIN);

export async function datei(browser, t, dir) {
  const { A, B, ok } = await pair(browser, 'Unser Hof');
  t.check('zwei Geräte spielen eine neue Welt', ok);
  await bothToMenu(A, B);
  const [first] = await shelf(A);
  const text = await saveFile(A, first.worldId);
  const again = await meet(A, B, first.worldId);
  await act(A);
  await act(A);
  await bothToMenu(A, B);
  const [later] = await shelf(A);
  t.check('A hat danach weitergespielt, ohne nach der Figur gefragt zu werden', again.ok && !again.asked && later.rev > first.rev, `Datei ${first.rev}, hier ${later.rev}`);

  // Die Welt gibt es schon: Tafel mit beiden Ständen
  const askedPanel = async (from = text) => {
    await loadFile(A, from);
    await A.page.waitForSelector(panelBtn('replace'), { timeout: 8000 }).catch(() => {});
    return panelTexts(A);
  };
  const seen = await askedPanel();
  t.check('die Tafel nennt beide Stände mit Spieltag und Zeit', seen?.title === '„Unser Hof“ gibt es hier schon' && /^Auf diesem Gerät: 1\. Frühling, Jahr 1, gesichert \d\d\.\d\d\.\d{4}, \d\d:\d\d$/.test(seen.text[0])
    && seen.text[1] === 'In der Datei: 1. Frühling, Jahr 1, Datei vom 20.12.2026, 18:02', j(seen));
  t.check('… sagt, dass die Datei älter ist und was für den gemeinsamen Rückschritt gilt', seen?.text[2] === 'Die Datei ist älter. Beim Ersetzen verliert dieses Gerät, was danach kam.' && /ladet ihn als Kopie/.test(seen.text[3])
    && j(seen.acts) === j(['primary:Als Kopie laden', 'danger:Ersetzen', ':Abbrechen']));
  await shot(A, dir, '10-welt-gibt-es-schon');
  await A.page.click(panelBtn('menu'));
  await rows(A);
  t.check('„Abbrechen“ ändert nichts', j(await shelf(A)) === j([later]));

  await askedPanel();
  await A.page.evaluate((s) => { const b = document.querySelector(s); b.click(); b.click(); }, panelBtn('copy'));
  await sleep(300);
  const copied = await note(A, '„Unser Hof (Kopie)“ ist geladen.');
  await rows(A);
  const two = await shelf(A);
  const copy = two.find((w) => w.worldId !== first.worldId);
  t.check('„Als Kopie laden“, auch doppelt gedrückt: Eine Kopie steht zusätzlich in der Liste, mit derselben Figur', copied && two.length === 2 && copy?.name === 'Unser Hof (Kopie)' && copy.rev === first.rev && copy.actorId === first.actorId
    && j(two.find((w) => w.worldId === first.worldId)) === j(later), j(two));

  await askedPanel();
  const kept = await A.page.evaluate(([r, m]) => { document.querySelector(r).click(); document.querySelector(m).click(); return !!document.querySelector(r); }, [panelBtn('replace'), panelBtn('menu')]);
  const replaced = await note(A, '„Unser Hof“ ist geladen.');
  await rows(A);
  const now = (await shelf(A)).find((w) => w.worldId === first.worldId);
  t.check('„Ersetzen“: Der Stand der Datei gilt, die Figur bleibt. „Abbrechen“ nimmt danach nichts mehr an', kept && replaced && now.rev === first.rev && now.actorId === first.actorId, j(now));

  const extra = await veraltet(A, t, dir, first.worldId, askedPanel);

  // Gelöscht und aus der Datei zurückgeholt: B lädt ein, A bekommt die freie Figur
  const drop = async (p) => {
    await p.page.click(`${WIN} [data-world="${first.worldId}"] [data-act="remove-world"]`);
    await p.page.click(`${WIN} [data-act="remove-yes"]`);
    await p.page.waitForSelector(`${WIN} [data-world="${first.worldId}"]`, { state: 'detached', timeout: 8000 });
    await loadFile(p, text);
    await p.page.waitForSelector(`${WIN} [data-world="${first.worldId}"]`, { timeout: 8000 });
  };
  await drop(A);
  t.check('gelöscht und neu geladen gehört die Welt noch keiner Figur, gefragt wird beim Laden nichts', (await stateOf(A)) === 'menu' && !(await A.page.$(panelBtn('replace'))) && (await shelf(A)).find((w) => w.worldId === first.worldId)?.actorId === null);
  const m1 = await meet(B, A, first.worldId);
  t.check('B lädt ein: A spielt auf Platz 1, B auf Platz 2', m1.ok && !m1.asked && (await slotOf(A)) === 1 && (await slotOf(B)) === 2, `A ${await slotOf(A)}, B ${await slotOf(B)}`);
  await bothToMenu(B, A);

  // B lädt selbst aus der Datei und eröffnet: Ohne die Frage wären die Figuren jetzt vertauscht
  await drop(B);
  await B.page.click(`${WIN} [data-world="${first.worldId}"] [data-act="open-world"]`);
  await B.page.waitForSelector(panelBtn('figure-2'), { timeout: 8000 }).catch(() => {});
  const who = await panelText(B);
  t.check('eröffnet B die Welt aus der Datei, fragt das Spiel nach der Figur', who?.title === 'Welche Figur spielst du in „Unser Hof“?' && j(who.acts) === j(['figure-1:Figur 1', 'figure-2:Figur 2', 'menu:Zurück']), j(who));
  const colors = await B.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-panel button i`)].map((i) => getComputedStyle(i).backgroundColor), WIN);
  t.check('… mit der Farbe des Oberteils', colors.length === 2 && colors[0] !== colors[1], j(colors));
  await shot(B, dir, '10-welche-figur');
  await B.page.click(panelBtn('menu'));
  await rows(B);
  const m2 = await meet(B, A, first.worldId, 2);
  t.check('„Zurück“ lässt alles offen, danach wählt B die eigene Figur: A bleibt auf Platz 1, B auf Platz 2', m2.ok && m2.asked && (await slotOf(A)) === 1 && (await slotOf(B)) === 2, `A ${await slotOf(A)}, B ${await slotOf(B)}`);
  const logs = [...extra, ...[A, B].flatMap((p) => p.logs)];
  for (const p of [A, B]) await p.close();
  return logs;
}

/** Liest die Wahl zwischen zwei Ständen. → [{ side, lines, more }, …] */
export const choiceCards = (p) => p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-choice-card`)].map((c) => ({ side: c.dataset.side, lines: [...c.querySelectorAll('.glim-choice-detail p')].map((x) => x.textContent), more: c.dataset.more === '1' })), WIN);

export async function wahl(browser, t, dir) {
  const { A, B, ok } = await pair(browser, 'Unser Hof');
  t.check('zwei Geräte spielen eine neue Welt', ok);
  await bothToMenu(A, B);
  const [{ worldId }] = await shelf(A);
  // Beide spielen getrennt weiter, je mit einem Hilfsgerät: A drei Schritte, B einen
  const logs = [];
  const alone = async (p, steps) => {
    const H = await openContext(browser, { tag: 'S9: ' });
    await desktop(H.page);
    await storeInstall(H.page);
    const m = await meet(p, H, worldId);
    for (let i = 0; i < steps; i += 1) await act(p);
    await bothToMenu(p, H);
    logs.push(...H.logs);
    await H.close();
    return m.ok;
  };
  const both = [await alone(A, 3), await alone(B, 1)];
  const saved = (p) => ses(p, (s) => s.library().then((l) => l.list()).then((l) => l.map(({ rev, savedAt }) => ({ rev, savedAt }))[0]));
  const [a, b] = [await saved(A), await saved(B)];
  t.check('beide spielen getrennt weiter', both.every(Boolean) && a.rev > b.rev, `A ${a.rev}, B ${b.rev}`);
  await A.page.click(`${WIN} [data-world="${worldId}"] [data-act="open-world"]`);
  await B.page.click(`${WIN} [data-way="join"]`);
  await B.page.fill(area('invite'), await code(A, 'invite'));
  await B.page.click(btn('join'));
  await A.page.fill(area('answer'), await code(B, 'answer'));
  await A.page.click(btn('connect'));
  await Promise.all([A, B].map((p) => p.page.waitForSelector(`${WIN} [data-view="choice"]`, { timeout: 20000 }).catch(() => {})));
  const [ca, cb] = [await choiceCards(A), await choiceCards(B)];
  t.check('nach getrenntem Weiterspielen zeigen beide Geräte auf beiden Karten dieselben Angaben', ca.length === 2 && j(ca) === j(cb), j(ca));
  const stampOf = (ms) => new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));
  t.check('jede Karte nennt Welt, Spieltag und die Zeit des letzten Sicherns, keine Revision', [[ca[0], a], [ca[1], b]].every(([c, s]) => c?.lines[0] === '„Unser Hof“ · 1. Frühling, Jahr 1' && c.lines.at(-1) === `Gesichert ${stampOf(s.savedAt)}` && !/Revision/.test(j(c))), j(cb));
  t.check('nur der weiter gespielte Stand trägt „Hier wurde mehr gespielt“', ca[0]?.side === 'host' && ca[0].more && !ca[1].more);
  await shot(B, dir, '9-wahl-karten');
  await A.page.click(`${WIN} [data-act="pick-host"]`);
  await B.page.click(`${WIN} [data-act="pick-host"]`);
  t.check('nach der Einigung spielen beide weiter', (await Promise.all([stateIs(A, 'playing'), stateIs(B, 'playing')])).every(Boolean));
  logs.push(...[A, B].flatMap((p) => p.logs));
  for (const p of [A, B]) await p.close();
  return logs;
}

const PARTS = { datei, fluechtig, trennung, platz, fenster, wahl };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await assertServer();
  const run = runDir('1i-speicher');
  const t = tally();
  t.note(`Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/1i-speicher.mjs ${process.argv.slice(2).join(' ')}`);
  const browser = await launch();
  const logs = [];
  for (const [name, part] of Object.entries(PARTS)) {
    if (process.argv.length > 2 && !process.argv.includes(name)) continue;
    t.note(`== ${name}`);
    try { logs.push(...await part(browser, t, run.dir)); } catch (err) { t.check(`${name} ohne Abbruch: ${String(err?.message || err).split('\n')[0]}`, false, (err?.stack || '').split('\n').slice(1, 4).join(' | ')); }
  }
  await closeAll(browser);
  const failed = t.done(logs.filter((l) => !EXPECTED.some(([re]) => re.test(l))));
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${new Date().toISOString()} · Node ${process.version}\n\n${t.lines.join('\n')}\n`);
  console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
  process.exit(failed ? 1 : 0);
}
