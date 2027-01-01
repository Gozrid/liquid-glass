// bilder.mjs — Bilderbögen einer Szene aus der Werkstatt, ohne Partie: schnell genug zum Nachstellen von Kameras. Das Szenentor ersetzt es nicht.
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:<port> GLIMMER_PLAYWRIGHT=<playwright> \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/szenen/bilder.mjs <szene>… [--format computer,hoch,quer,vollquer,tablet]
//       [--abschnitt 2,3] [--zeit 0.1,0.5,1] [--welt gefahren | gebaut | <Musterwelt>] [--sicht 1] [--ziel <ordner>] [--gross]
//
// Je Szene und Bildformat ein Bogen mit jedem Abschnitt zu den genannten Anteilen seiner Dauer (Vorgabe 0.1, 0.5, 1). Endet mit Pfaden und den
// Meldungen der Werkstatt. --gross legt die einzelnen Bilder in voller Größe daneben. --welt gebaut stellt alle Dorfbauten
// dazu. --sicht 1 zeigt das Gerät der zweiten Spielerin.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, PLAN, assertServer, closeAll, launch, mod, openContext, sleep } from '../lib.mjs';

const args = process.argv.slice(2), opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]; };
const wanted = args.filter((a, i) => !a.startsWith('--') && (i === 0 || !args[i - 1].startsWith('--') || args[i - 1] === '--gross'));
const { allScenes } = await import(mod('glimmer/scene/list.js'));
const ids = wanted.flatMap((a) => (a === 'alle' ? allScenes().map((s) => s.id) : [a]));
if (!ids.length) { console.error('Welche Szene? Aufruf: bilder.mjs <kennung>… | alle'); process.exit(2); }
const SIZE = { computer: [1280, 800], tablet: [1180, 820], hoch: [390, 844], quer: [832, 220], vollquer: [844, 390] };
const formats = opt('format', 'computer,hoch,quer,tablet').split(','), parts = opt('zeit', '0.1,0.5,1').split(',').map(Number), only = opt('abschnitt', null)?.split(',').map(Number) ?? null;
const dir = path.resolve(opt('ziel', path.join(PLAN, '.lokal/bilder'))), big = args.includes('--gross');
fs.mkdirSync(dir, { recursive: true });
await assertServer();
const browser = await launch(), { page, logs } = await openContext(browser);
let bad = 0;
for (const id of ids) {
  await page.goto('about:blank');
  await page.goto(`${BASE}/plan/glimmertal/werkstatt/index.html#${new URLSearchParams({ szene: id, folge: '0', welt: opt('welt', 'friedlich'), sicht: opt('sicht', '0') })}`);
  await page.waitForFunction(() => window.werkstatt?.fertig || window.werkstatt?.fehler, null, { timeout: 60000 });
  await page.addStyleTag({ content: '#schau { position: fixed !important; inset: 0; z-index: 50; } #ueber { display: none; }' });
  const stand = () => page.evaluate(() => window.werkstatt.stand());
  const note = await page.evaluate(() => window.werkstatt.fehler ?? window.werkstatt.meldungen().filter((m) => m.art === 'fehler').map((m) => m.text).join('\n'));
  if (note) { bad += 1; console.log(`FEHLER ${id}\n${note}`); }
  const { dauern, szene } = await stand();
  if (szene !== id) { bad += 1; console.log(`FEHLER ${id} · die Werkstatt kennt diese Szene nicht`); continue; }
  for (const format of formats) {
    const [w, h] = SIZE[format], shots = [];
    await page.setViewportSize({ width: w + 16, height: h + 16 });
    await page.locator('#format').evaluate((e, f) => { e.value = f; e.dispatchEvent(new Event('change')); }, format);
    for (const [i, d] of dauern.entries()) {
      if (d === null || (only && !only.includes(i))) continue;
      for (const part of parts) {
        await page.evaluate(([b, t]) => window.werkstatt.springe(b, t), [i, d * part]);
        await sleep(90);
        await page.waitForFunction(() => window.werkstatt.stand().geladen, null, { timeout: 30000 }).catch(() => console.log(`Hinweis ${id} · Abschnitt ${i}: Umgebung lädt nicht`));
        await sleep(60);
        const image = await page.locator('#rahmen').screenshot({ type: 'jpeg', quality: 78 });
        if (big) fs.writeFileSync(path.join(dir, `${id}-${format}-${String(i).padStart(2, '0')}-${part}.jpg`), image);
        shots.push([`${i} · ${(d * part).toFixed(1)} s`, image]);
      }
    }
    const width = { computer: 420, tablet: 400, quer: 430, vollquer: 430, hoch: 200 }[format], cols = Math.min(shots.length, format === 'hoch' ? 9 : Math.max(3, parts.length));
    const ctx = await browser.newContext({ viewport: { width: cols * (width + 8) + 8, height: 400 } }), sheet = await ctx.newPage();
    await sheet.setContent(`<style>body{margin:4px;background:#222;color:#eee;font:13px system-ui}main{display:flex;flex-wrap:wrap;gap:8px}figure{margin:0;width:${width}px}img{width:100%;display:block}</style><main>${shots.map(([t, b]) => `<figure><img src="data:image/jpeg;base64,${b.toString('base64')}">${t}</figure>`).join('')}</main>`);
    const file = path.join(dir, `${id}-${format}.jpg`);
    await sheet.screenshot({ path: file, fullPage: true, type: 'jpeg', quality: 74 });
    await ctx.close();
    console.log(file);
  }
}
for (const l of new Set(logs)) if (!/GPU stall|WebGL warning/.test(l)) console.log(l);
await closeAll(browser);
process.exit(bad ? 1 : 0);
