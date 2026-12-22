import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../../tests/package.json', import.meta.url));
const { chromium } = require('playwright-core');
const src = readFileSync(new URL('./patch.js', import.meta.url), 'utf8').replace(/export /g, '');
const b = await chromium.launch({ headless: true, args: ['--mute-audio'] }).catch(() => chromium.launch({ headless: true, channel: 'chrome', args: ['--mute-audio'] }));
const page = await b.newPage();
await page.setContent('<div id="box"></div>');
await page.addScriptTag({ content: src + `
  window.hits = 0; let n = 0; let extra = false;
  const make = () => [ 'a','b','c' ].concat(extra ? ['0neu'] : []).sort().map((id) => { const e = document.createElement('button'); e.dataset.act='item'; e.dataset.item=id; e.style.cssText='display:block;width:200px;height:40px';
    e.innerHTML = '<span>'+id+'</span><small>'+(n)+' Stück</small>'; e._run = () => { window.last = n; }; return e; });
  const inp = () => { const e = document.createElement('input'); e.dataset.key='name'; return e; };
  window.go = (mode, ms) => { clearInterval(window.t); window.hits = 0; window.t = setInterval(() => { n++; const kids=[...make(), inp()]; mode === 'patch' ? patch(box, kids) : box.replaceChildren(...kids); }, ms); };
  window.flip = () => { extra = !extra; };
  box.addEventListener('click', (e) => { if (e.target.closest('[data-item="b"]')) window.hits++; });
` });
for (const mode of ['replace', 'patch']) {
  await page.evaluate((m) => go(m, 50), mode); await page.waitForTimeout(120);
  const r = await page.locator('[data-item="b"] small').boundingBox();
  for (let i = 0; i < 20; i++) { await page.mouse.move(r.x + 5, r.y + 5); await page.mouse.down(); await page.waitForTimeout(150); await page.mouse.up(); }
  console.log(mode, 'angekommen', await page.evaluate(() => hits), 'von 20');
}
await page.click('input'); await page.keyboard.type('Erdbeeren am Bach', { delay: 40 });
console.log('Eingabe bleibt:', await page.evaluate(() => [document.activeElement.tagName, document.activeElement.value, document.activeElement.selectionStart]));
await page.evaluate(() => { window.ref = document.querySelector('[data-item="b"]'); flip(); }); await page.waitForTimeout(120);
console.log('Knopf bleibt derselbe beim Einfügen davor:', await page.evaluate(() => ref === document.querySelector('[data-item="b"]') && document.querySelectorAll('button').length === 4 && document.querySelector('button').dataset.item === '0neu'));
await b.close();
