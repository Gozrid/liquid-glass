// Speicherproben mit zwei Kontexten. Aufruf: GLIMMER_URL=http://127.0.0.1:8052 python3 plan/glimmertal/tests/sperre.py node …/browser-proben.mjs <teil…>
import * as H from './browser-hilfen.mjs';
const parts = process.argv.slice(2);
const b = await H.launch();
const mk = (o = {}) => H.openContext(b, { width: 900, height: 640, ...o });
const out = (k, v) => console.log(`${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
async function pair({ initA = null, initB = null } = {}) {
  const A = await mk({ tag: 'A ', init: initA }); const B = await mk({ tag: 'B ', init: initB });
  await H.devApp(A.page); await H.devApp(B.page);
  await H.newWorld(A, 'Probe'); await H.stateIs(A, 'lobby'); await H.join(B); await H.stateIs(B, 'lobby');
  out('verbunden', await H.connect(A, B)); return [A, B];
}
const T = {
  /** Der Browser beendet die Datenbankverbindung (Safari im Hintergrund, Speicher geräumt). */
  async verbindung() {
    const [A, B] = await pair({ initA: H.HOLD_DB });
    await H.act(A); await H.sleep(2600); out('vorher', { rev: await H.rev(A), hud: await H.hud(A) });
    out('close ausgelöst', await A.page.evaluate(() => { let n = 0; for (const d of window.__dbs) if (d.name === 'fableos-glimmer') { d.close(); d.dispatchEvent(new Event('close')); n += 1; } return n; }));
    for (let i = 0; i < 4; i++) { await H.act(A); await H.sleep(300); }
    out('danach 8 s', await H.watchHud(A, 40, 200)); out('rev im Spiel', await H.rev(A));
    await A.page.screenshot({ path: new URL('SPEI-verbindung-spiel.jpg', import.meta.url).pathname, type: 'jpeg', quality: 70 });
    await A.page.keyboard.press('Escape'); await H.sleep(300); await A.page.click(`${H.WIN} .glim-panel button[data-act="menu"]`); await H.stateIs(A, 'menu'); await H.sleep(1500);
    out('Startmenü danach', await H.text(A, '.glim-start-box'));
    await A.page.screenshot({ path: new URL('SPEI-verbindung-menue.jpg', import.meta.url).pathname, type: 'jpeg', quality: 70 });
    await A.page.reload(); await A.page.waitForSelector(`${H.WIN} .glim-world`, { timeout: 20000 }); out('nach Neuladen A', await H.worlds(A)); out('B hat', await H.rev(B) ?? await H.worlds(B));
    out('Konsole A', [...new Set(A.logs)].slice(0, 5)); await A.close(); await B.close();
  },
  /** Kontingent erschöpft. */
  async kontingent() {
    const [A, B] = await pair(); await H.act(A); await H.sleep(2600); const before = await H.rev(A);
    // Die Quotenvorgabe von CDP greift bei IndexedDB nicht. Deshalb bricht jede Schreibtransaktion ab wie bei QuotaExceededError.
    await A.page.evaluate(() => { const put = IDBObjectStore.prototype.put; window.__voll = true; IDBObjectStore.prototype.put = function (...a) { const r = put.apply(this, a); if (window.__voll && this.transaction.db.name === 'fableos-glimmer') { const t = this.transaction; queueMicrotask(() => { try { t.abort(); } catch { /* schon beendet */ } }); } return r; }; });
    let seen = {}; for (let i = 0; i < 10; i++) { await H.act(A); for (const [k, n] of Object.entries(await H.watchHud(A, 5, 200))) seen[k] = (seen[k] || 0) + n; }
    out('10 s bei vollem Kontingent', seen); out('Speicherstatus', await H.ses(A, (s) => s.net.store.status())); out('rev', [before, await H.rev(A)]);
    await A.page.screenshot({ path: new URL('SPEI-kontingent.jpg', import.meta.url).pathname, type: 'jpeg', quality: 70 });
    out('Gemeinsam sichern', await H.ses(A, (s) => s.saveTogether())); await H.sleep(300); out('Anzeige danach', await H.hud(A));
    await A.page.evaluate(() => { window.__voll = false; }); await H.act(A); await H.sleep(3000); out('Platz wieder da', { status: await H.ses(A, (s) => s.net.store.status()), hud: await H.hud(A) });
    await A.close(); await B.close();
  },
  /** Zweiter Tab öffnet dieselbe Welt, während im ersten gespielt wird. */
  async tabs() {
    const [A, B] = await pair(); for (let i = 0; i < 3; i++) await H.act(A); await H.sleep(2600);
    const p2 = await A.ctx.newPage(); const A2 = { page: p2 }; await H.devApp(p2); await p2.waitForSelector(`${H.WIN} [data-act="open-world"]`); await p2.click(`${H.WIN} [data-act="open-world"]`); out('Tab 2', await H.stateIs(A2, 'lobby'));
    await A.page.bringToFront(); for (let i = 0; i < 6; i++) { await H.act(A); await H.sleep(300); }
    out('Tab 1 danach', await H.watchHud(A, 25, 200)); await p2.close(); for (let i = 0; i < 3; i++) await H.act(A); await H.sleep(2600);
    out('Tab 2 zu, Tab 1', { status: await H.ses(A, (s) => s.net.store.status()), hud: await H.hud(A), rev: await H.rev(A) });
    await A.page.keyboard.press('Escape'); await H.sleep(300); await A.page.click(`${H.WIN} .glim-panel button[data-act="menu"]`); await H.stateIs(A, 'menu'); await H.sleep(1500);
    out('Liste A', await H.worlds(A)); out('Liste B', (await H.worlds(B))); await A.close(); await B.close();
  },
  /** Gast ohne dauerhaften Speicher: Was behauptet „Gemeinsam sichern“? */
  async privat() {
    const [A, B] = await pair({ initB: H.NO_IDB }); await H.act(A); await H.sleep(500);
    out('saveTogether', await H.ses(A, (s) => s.saveTogether())); await H.sleep(300); out('A', await H.hud(A)); out('B', await H.hud(B));
    await B.page.screenshot({ path: new URL('SPEI-privat-gast.jpg', import.meta.url).pathname, type: 'jpeg', quality: 70 });
    await A.page.keyboard.press('Escape'); await H.sleep(300); await A.page.click(`${H.WIN} .glim-panel button[data-act="menu"]`); await H.stateIs(A, 'menu'); await H.sleep(1200); out('Weltliste A', await H.text(A, '.glim-worlds'));
    await H.sleep(500); if (await B.page.$(`${H.WIN} [data-act="menu"]`)) await B.page.click(`${H.WIN} [data-act="menu"]`); await H.stateIs(B, 'menu'); await H.sleep(800); out('Startmenü B', await H.text(B, '.glim-start-box'));
    await A.close(); await B.close();
  },
  /** Gast stellt die Welt aus der Datei her und lädt ein: Wer spielt welche Figur? */
  async figuren() {
    const [A, B] = await pair(); await H.act(A); await H.sleep(500);
    const who = async () => ({ A: await H.ses(A, (s) => s.play.debug.records && Object.values(s.play.debug.sim.readState().actors).find((x) => x.id === s.play.debug.actorId).slot), B: await H.ses(B, (s) => Object.values(s.play.debug.sim.readState().actors).find((x) => x.id === s.play.debug.actorId).slot) });
    out('Platz am ersten Tag', await who());
    const id = (await H.worlds(A))[0].id; const leave = async (p) => { await p.page.keyboard.press('Escape'); await H.sleep(300); await p.page.click(`${H.WIN} button[data-act="menu"]`); await H.stateIs(p, 'menu'); await H.sleep(1200); };
    await leave(A); await H.stateIs(B, ['paused', 'lobby']); await B.page.click(`${H.WIN} button[data-act="menu"]`); await H.stateIs(B, 'menu'); await H.sleep(1200);
    const file = await H.ses(B, (s, i) => s.library().then((l) => l.exportWorld(i)), id);
    const load = () => B.page.setInputFiles(`${H.WIN} [data-field="world-file"]`, { name: 'probe.glimmertal.world', mimeType: 'application/json', buffer: Buffer.from(file) });
    await load(); await H.sleep(600); out('Import bei vorhandener Welt', await H.text(B, '.glim-start-note'));
    await B.page.click(`${H.WIN} [data-act="remove-world"]`); await B.page.click(`${H.WIN} [data-act="remove-yes"]`); await H.sleep(500); await load(); await H.sleep(800); out('nach Löschen und Import', await H.text(B, '.glim-start-note')); out('B Liste', await H.worlds(B));
    await B.page.click(`${H.WIN} [data-act="open-world"]`); await H.stateIs(B, 'lobby'); await H.join(A); await H.stateIs(A, 'lobby'); out('verbunden', await H.connect(B, A)); out('Platz, wenn B nach dem Import einlädt', await who());
    await leave(B); await H.stateIs(A, ['paused', 'lobby']); await A.page.click(`${H.WIN} button[data-act="menu"]`); await H.stateIs(A, 'menu'); await H.sleep(1200);
    await A.page.click(`${H.WIN} [data-act="open-world"]`); await H.stateIs(A, 'lobby'); await H.join(B); await H.stateIs(B, 'lobby'); out('verbunden', await H.connect(A, B)); out('Platz, wenn wieder A einlädt', await who());
    await A.close(); await B.close();
  },
  /** Welt mit HTML im Namen und mit unmöglichen Grenzen: Liste, Öffnen, Beitreten. */
  async datei() {
    const fs = await import('node:fs'); const src = JSON.parse(fs.readFileSync(new URL('../../../../tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world', import.meta.url), 'utf8'));
    const A = await mk({ tag: 'A ' }), B = await mk({ tag: 'B ' }); await H.devApp(A.page); await H.devApp(B.page);
    src.world.records.world.info.name = '<img src=x onerror=alert(1)>'; src.world.bounds = { min: [-100000, 0, -100000], max: [100000, 64, 100000] };
    await A.page.setInputFiles(`${H.WIN} [data-field="world-file"]`, { name: 'x.world', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(src)) }); await H.sleep(1500);
    out('Meldung', await H.text(A, '.glim-start-note')); out('img im Fenster', await A.page.evaluate((w) => document.querySelectorAll(`${w} .glim-worlds img`).length, H.WIN));
    await A.page.click(`${H.WIN} [data-act="open-world"]`); out('Lobby', await H.stateIs(A, 'lobby')); await H.join(B); await H.stateIs(B, 'lobby'); out('spielt', await Promise.race([H.connect(A, B), H.sleep(40000)]));
    for (const [n, p] of [['A', A], ['B', B]]) out(n, { state: await p.page.evaluate((w) => document.querySelector(`${w} .glim`)?.dataset.state, H.WIN), ansicht: await H.text(p, '.glim-over'), knoepfe: await p.page.evaluate((w) => document.querySelectorAll(`${w} .glim-over button`).length, H.WIN), log: [...new Set(p.logs)].slice(-3) });
    await A.page.screenshot({ path: new URL('SPEI-haengt.jpg', import.meta.url).pathname, type: 'jpeg', quality: 70 });
    await A.close(); await B.close();
  },
};
for (const k of parts) { console.log(`\n== ${k}`); try { await T[k](); } catch (e) { console.log('ABBRUCH', e.message.split('\n')[0]); } }
await H.closeAll(b); process.exit(0);
