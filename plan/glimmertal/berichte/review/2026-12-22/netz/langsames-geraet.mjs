// NETZ: Beitritt eines langsamen Geräts zur Musterwelt der Vollversion. Prozessor des Gasts bzw. der Gastgeberin über CDP gedrosselt.
import fs from 'node:fs';
import { pair, ses, sleep, closeAll, connect, stateIs } from './hilfen.mjs';
const file = new URL('../../../../tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world', import.meta.url);
const { browser, A, B } = await pair({ join: false });
await ses(A, (s) => { document.querySelector('.glim-lobby [data-act="back"]').click(); }); await stateIs(A, 'menu');
const id = await ses(A, async (s, t) => { const l = await s.library(); return (await l.importWorld(t)).worldId ?? (await l.list())[0].worldId; }, fs.readFileSync(file, 'utf8'));
for (const rate of [1, 4, 8, 14]) {
  for (const who of ['gast', 'gastgeberin']) {
    if (rate === 1 && who === 'gastgeberin') continue;
    const slow = who === 'gast' ? B : A; const cdp = await slow.ctx.newCDPSession(slow.page);
    await stateIs(A, 'menu'); await ses(A, (s, w) => s.openWorld(w), id);
    if (await ses(B, (s) => s.state) === 'menu') await ses(B, (s) => s.joinWorld());
    await slow.page.evaluate(() => { window.__long = []; window.__o?.disconnect(); window.__o = new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))); window.__o.observe({ entryTypes: ['longtask'] }); });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    const r = await connect(A, B, 60000); await sleep(12000);
    const st = [await ses(A, (s) => s.state), await ses(B, (s) => s.state)];
    const long = await slow.page.evaluate(() => window.__long.sort((a, b) => b - a).slice(0, 3));
    const text = await A.page.evaluate(() => document.querySelector('.glim-panel')?.textContent || '');
    console.log(`×${rate} ${who}: spielbereit nach ${r.ms} ms (${r.ok}), 12 s später A=${st[0]} B=${st[1]}, längste Blockaden ${long.join(', ')} ms ${text}`);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    for (const p of [A, B]) { if (await ses(p, (s) => s.state) !== 'menu') { if (await ses(p, (s) => s.state) === 'playing') { await p.page.keyboard.press('Escape'); await p.page.evaluate(() => document.querySelector('.glim-play canvas')?.focus()); if (!(await p.page.$('.glim-panel [data-act="menu"]'))) await p.page.keyboard.press('Escape'); } await p.page.click('.glim-panel [data-act="menu"]').catch(() => {}); await stateIs(p, 'menu'); } }
  }
}
console.log('Konsole', JSON.stringify([...new Set([...A.logs, ...B.logs])].slice(0, 6)));
await closeAll(browser); process.exit(0);
