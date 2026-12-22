// spiel.mjs — Kurzbefehle für den Durchlauf (werden bei jeder Änderung neu geladen).
export function make(g) {
  const { h1, h2, h6, h7, lib } = g;
  const { WIN, dbg, until } = h1;
  const o = {};
  o.WIN = WIN; o.dbg = dbg; o.until = until;
  o.shot = async (p, name) => { const f = `${g.SHOTS}/${name}.png`; await p.page.screenshot({ path: f }); return f; };
  /** Beide Bilder */
  o.shots = async (name) => { await Promise.all([o.shot(g.A, name + '-A'), o.shot(g.B, name + '-B')]); return 'Bilder ' + name; };
  /** Sichtbarer Text des Spielfensters */
  o.text = (p) => p.page.evaluate((w) => document.querySelector(w)?.innerText?.replace(/\n{2,}/g, '\n') ?? document.body.innerText.slice(0, 3000), WIN);
  o.key = (p, k) => p.page.keyboard.press(k);
  o.hold = async (p, k, ms) => { await p.page.keyboard.down(k); await g.sleep(ms); await p.page.keyboard.up(k); };
  o.click = (p, sel) => p.page.locator(`${WIN} ${sel}`).first().click({ timeout: 6000 });
  /** Klick auf sichtbaren Knopf nach Beschriftung */
  o.press = (p, label) => p.page.locator(`${WIN} button:visible`, { hasText: label }).first().click({ timeout: 6000 });
  o.go = (p, to, near = 0) => h7.go(p, to, { near });
  o.pos = (p) => dbg(p, (d) => d.me().pos.map((v) => +v.toFixed(1)));
  o.look = (p, at) => h6.lookAt(p, at);
  /** Blick auf die Oberseite einer Zelle, dann Q */
  o.q = async (p, c, n = 1) => { if (c) await h6.lookAt(p, [c[0] + 0.5, c[1] + 0.9, c[2] + 0.5]); await g.sleep(160); const u = await dbg(p, (d) => d.use()); for (let i = 0; i < n; i++) { await p.page.keyboard.press('KeyQ'); await g.sleep(220); } return u; };
  o.hint = (p) => p.page.evaluate((w) => [...document.querySelectorAll(w + ' .glim-hud-status.is-on, ' + w + ' [data-glim-hint]')].filter((e) => !e.hidden).map((e) => e.innerText).join(' | '), WIN);
  o.slotOf = async (p, item) => { const b = await dbg(p, (d) => d.bar()); const i = b.indexOf(item); if (i < 0) throw new Error(item + ' nicht in der Leiste: ' + b); await p.page.keyboard.press('Digit' + (i + 1)); await g.sleep(150); };
  /** Offene Tafel als Text (alles außer HUD) */
  o.panelText = (p) => p.page.evaluate((w) => [...document.querySelectorAll(w + ' [data-view][data-open="true"], ' + w + ' .glim-panel')].filter((e) => e.offsetParent).map((e) => e.innerText.replace(/\n{2,}/g, '\n')).join('\n==\n'), WIN);
  o.time = (p) => dbg(p, (d) => { const t = d.time(); return `Tag ${t.day} ${t.hour}:${String(Math.floor(t.minute ?? 0) % 60).padStart(2, "0")}`; });
  /** Zu einer Bewohnerin gehen und ansprechen → Text der Tafel (bleibt offen) */
  o.talk = async (p, id) => {
    const who = async () => (await dbg(p, (d) => d.people())).find((x) => x.id === id);
    for (let i = 0; i < 6; i++) {
      let w = await who(); if (!w) return id + ' nirgends';
      const m = await dbg(p, (d) => d.me().pos);
      if (Math.hypot(w.pos[0] - m[0], w.pos[2] - m[2]) > 2.6) await h7.go(p, w.pos, { near: 2.2 }).catch((e) => { o.err = e.message; });
      w = await who(); await h6.lookAt(p, [w.pos[0], w.pos[1] + 1.3, w.pos[2]]); await g.sleep(350);
      if (/Ansprechen/.test(await o.hint(p))) { await p.page.keyboard.press('KeyQ'); await g.sleep(700); return o.panelText(p); }
      await g.sleep(500);
    }
    return `${id}: kein Gespräch (${await o.hint(p)}) ${o.err ?? ''}`;
  };
  o.chapterText = async (p) => { await h6.openJournal(p, 'chapter'); await g.sleep(300); return h6.node(p, h6.journal).innerText(); };
  o.agree = async (p) => { await h6.openJournal(p, 'chapter'); await g.sleep(250); await h6.command(p, 'agree').click({ timeout: 5000 }); await g.sleep(700); const t = (await h6.node(p, h6.journal).innerText()).replace(/\n+/g, '\n'); await h6.closeJournal(p); return t; };
  return o;
}
