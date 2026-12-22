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
  o.creatures = (p) => dbg(p, (d) => { const m = d.me().pos; return d.scene().props.filter((x) => x.kind === 'creature').map((c) => ({ id: c.id, type: c.type, pos: c.pos, r: +Math.hypot(c.pos[0] - m[0], c.pos[2] - m[2]).toFixed(1) })).sort((a, b) => a.r - b.r); });
  /** Nächstes Wesen angreifen: hinlaufen (W gehalten) und mit Linksklick schlagen → Verlauf */
  o.fight = async (p, { ms = 20000, type = null } = {}) => {
    const log = []; const t0 = Date.now(); let down = false; let id = null;
    while (Date.now() - t0 < ms) {
      const list = (await o.creatures(p)).filter((c) => !type || c.type === type); const c = list.find((x) => x.id === id) ?? list[0];
      if (!c || (id && c.id !== id)) { log.push(id ? `${id} weg` : 'kein Wesen'); break; }
      id = c.id; const f = await dbg(p, (d) => d.fight()); if (f.fallen) { log.push('gefallen'); break; }
      await h6.lookAt(p, [c.pos[0], c.pos[1] + 0.5, c.pos[2]]);
      const far = c.r > 2.2;
      if (far && !down) { await p.page.keyboard.down('KeyW'); down = true; } if (!far && down) { await p.page.keyboard.up('KeyW'); down = false; }
      if (!far) { await g.sleep(60); const hi = await o.hint(p); await p.page.mouse.click(612, 397); log.push(`${c.r} mut ${f.mut} ${hi.replace(/\n/g, ' ')}`); await g.sleep(420); } else { if (Math.random() < 0.06) await p.page.keyboard.press('Space'); await g.sleep(60); }
    }
    if (down) await p.page.keyboard.up('KeyW');
    return log;
  };
  /** Blöcke in der Nähe nach Art (ohne Boden und Wände) – ersetzt das Umsehen im Raum */
  o.around = (p, r = 10, rx = null) => dbg(p, (d, [r, rx]) => { const m = d.me().pos.map(Math.floor); const out = {}; const re = rx ? new RegExp(rx) : null;
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) for (let y = -3; y <= 5; y++) { const X = m[0] + x, Y = m[1] + y, Z = m[2] + z; if (!d.world.inBounds(X, Y, Z)) continue; const b = d.block(X, Y, Z);
      if (re ? !re.test(b) : /air|grass|dirt|stone$|plank$|log|leaves|gravel|cobble|water|sand|roof|brick/.test(b)) continue; (out[b] ??= []).push([X, Y, Z].join()); } for (const k in out) if (out[k].length > 8) out[k] = out[k].slice(0, 8).concat('…' + out[k].length); return out; }, [r, rx]);
  /** Rezept in der offenen Tafel n-mal herstellen */
  o.make = async (p, name, n = 1) => { const b = `${WIN} [data-view="craft"][data-open="true"] `; const id = await p.page.evaluate(([b, n]) => [...document.querySelectorAll(b + '[data-act="recipe"]')].find((e) => e.innerText.trim().split('\n')[0].trim() === n)?.dataset.recipe, [b, name]); if (!id) throw new Error('Rezept fehlt: ' + name);
    const c = p.page.locator(b + `[data-act="recipe"][data-recipe="${id}"]`);
    await c.click({ timeout: 4000 }); await g.sleep(250); const m = p.page.locator(b + '[data-act="make"]'); if (!(await m.isVisible())) { await c.click(); await g.sleep(250); }
    for (let i = 0; i < n; i++) { await m.click({ timeout: 4000 }); await g.sleep(450); } };
  /** Eine Feldzelle bearbeiten, solange Q etwas Bäuerliches vorschlägt */
  o.tend = async (p, c, max = 4) => { const r = []; const m = await dbg(p, (d) => d.me().pos); if (Math.hypot(c[0] + 0.5 - m[0], c[2] + 0.5 - m[2]) > 3) await h7.go(p, [c[0] + 0.5, c[1] + 1, c[2] - 1.5], { near: 1.2 }).catch((e) => r.push('Weg'));
    for (let i = 0; i < max; i++) { await h6.lookAt(p, [c[0] + 0.5, c[1] + 0.95, c[2] + 0.5]); await g.sleep(260); const u = await dbg(p, (d) => d.use()); if (!/^farm\./.test(u?.kind ?? '')) { r.push(u?.kind ?? '-'); break; } await p.page.keyboard.press('KeyQ'); await g.sleep(420); r.push(u.kind.slice(5)); const h = await o.hint(p); if (/Kein Wasser/.test(h)) { r.push('leer'); break; } } return r.join('>'); };
  o.fill = async (p) => { await h7.go(p, [-9.5, 20, 10.2], { near: 0.6 }); await h6.lookAt(p, [-9.5, 19.8, 12.5]); await g.sleep(300); await p.page.keyboard.press('KeyQ'); await g.sleep(500); return o.hint(p); };
  o.sleepBoth = async () => { const { A, B } = g; const e = [];
    await Promise.all([[A, -10.5], [B, -8.5]].map(async ([p, z]) => { await h7.go(p, [-3.5, 20, z], { near: 0.5 }).catch((x) => e.push(x.message.slice(0, 120))); await h6.lookAt(p, [-4.5, 20.4, z]); await g.sleep(400); }));
    const day = await dbg(A, (d) => d.time().day); await A.page.keyboard.press('KeyQ'); await g.sleep(300); await B.page.keyboard.press('KeyQ'); await until(A, (d, n) => d.time().day > n && d.time().hour >= 6, day, 15000); await g.sleep(1200);
    const t = (await o.text(A)).split('Guten Morgen!')[1] ?? 'keine Morgenkarte'; for (const p of [A, B]) await h7.dismiss(p); return [...e, await o.time(A), t.replace(/\n+/g, ' ')].join(' | '); };
  return o;
}
