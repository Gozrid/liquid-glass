// Inventar und Werkbank, während die andere baut; Abspann (Selbstlauf, reduzierte Bewegung); Dorfladen; helles Thema.
import { launch, closeAll, sleep, partie, WIN, MUSTER, dbg, messen, kurz } from './hilfen.mjs';
import { go, standNear } from '../../../../../tests/browser/7q-hilfen.mjs';
const b = await launch();
const vis = (p, sel) => p.page.locator(`${WIN} ${sel}`).first();
try {
  const [A, B] = await partie(b, { a: 'gross', b: 'quer', welt: MUSTER, reduced: true });
  console.log('Abspann bei reduzierter Bewegung');
  await A.page.keyboard.press('KeyJ'); await sleep(600); await vis(A, "[data-view=\"journal\"] [data-key=\"tab-chapter\"]").click(); await sleep(400);
  await vis(A, '[data-view="journal"] [data-key="credits"]').click(); await sleep(800); await A.shot('abspann');
  const seite = () => A.page.evaluate((w) => document.querySelector(`${w} .glim-credits`)?.innerText.replace(/\n+/g, ' | ').slice(0, 90), WIN);
  let last = await seite(); console.log('0 s', last); const t0 = Date.now(); let n = 0;
  while (Date.now() - t0 < 24000 && n < 3) { const s = await seite(); if (s !== last) { console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', s); last = s; n++; } await sleep(200); }
  console.log(kurz(await messen(A, `${WIN} .glim-credits`)));
  await A.page.keyboard.press('Escape'); await sleep(600);
  for (let i = 0; i < 3 && await vis(A, '[data-view="journal"][data-open="true"]').isVisible().catch(() => false); i++) { await A.page.keyboard.press('Escape'); await sleep(400); }
  console.log('Inventar, während die andere setzt und abbaut');
  await A.page.evaluate(() => { window.__k = []; document.addEventListener('click', (e) => window.__k.push(e.target.closest?.('[data-item]')?.dataset.item ?? 'daneben'), true); });
  await A.page.keyboard.press('KeyE'); await sleep(500);
  const quote = async (n, ms) => { let ok = 0; for (let i = 0; i < n; i++) { const [x, y, id] = await A.page.evaluate((w) => { const e = document.querySelector(`${w} [data-view="inventory"] [data-act="item"]`); const r = e.getBoundingClientRect(); window.__k.length = 0; return [r.x + r.width / 2, r.y + r.height / 2, e.dataset.item]; }, WIN); await A.page.mouse.move(x, y); await A.page.mouse.down(); await sleep(ms); await A.page.mouse.up(); await sleep(150); if (await A.page.evaluate((k) => window.__k.includes(k), id)) ok++; } return `${ok}/${n}`; };
  console.log('andere steht 150 ms:', await quote(15, 150));
  await dbg(B, (d) => d.look(0.3, -0.8)); await sleep(300);
  let an = true, rev0 = await dbg(A, (d) => d.rev()); const bau = (async () => { while (an) { await B.page.locator(`${WIN} button[data-act="break"]:visible`).tap().catch(() => {}); await sleep(200); await B.page.locator(`${WIN} button[data-act="place"]:visible`).tap().catch(() => {}); await sleep(200); } })();
  const t1 = Date.now(); console.log('andere baut 150 ms:', await quote(30, 150), 'Revisionen/s', ((await dbg(A, (d) => d.rev()) - rev0) / ((Date.now() - t1) / 1000)).toFixed(1)); an = false; await bau;
  await A.page.keyboard.press('Escape'); await sleep(300);
  console.log('Werkbank');
  const wb = await dbg(A, (d) => { const me = d.me().pos.map(Math.floor); const out = []; for (let x = me[0] - 90; x < me[0] + 90; x++) for (let z = me[2] - 90; z < me[2] + 90; z++) for (let y = 14; y < 34; y++) if (d.world.inBounds(x, y, z) && d.block(x, y, z) === 'block.workbench') out.push([x, y, z]); return out.sort((p, q) => Math.hypot(p[0] - me[0], p[2] - me[2]) - Math.hypot(q[0] - me[0], q[2] - me[2])); });
  console.log(JSON.stringify(wb?.slice(0, 4)));
  for (const w of wb.slice(0, 3)) { try { const s = (await standNear(A, w))[0]; await go(A, s); await dbg(A, (d, q) => { const f = d.me().pos; const dx = q[0] + 0.5 - f[0], dy = q[1] + 0.6 - f[1] - 1.62, dz = q[2] + 0.5 - f[2]; d.look(Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))); }, w); await sleep(500); await A.page.keyboard.press('KeyQ'); await sleep(900); break; } catch (e) { console.log(e.message.slice(0, 200)); } }
  await A.shot('werkbank'); console.log(await A.page.evaluate((w) => { const v = document.querySelector(`${w} [data-view="craft"]`); if (!v) return 'keine Werkbank offen'; const r = v.querySelectorAll('[data-recipe]'); const s = [...v.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 20 && getComputedStyle(e).overflowY !== 'visible'); return `${r.length} Rezepte, Liste ${s?.scrollHeight} px hoch bei ${s?.clientHeight} px sichtbar, Knöpfe: ${[...v.querySelectorAll('button:not([data-recipe])')].map((x) => x.textContent.trim()).join(' · ').slice(0, 300)}`; }, WIN));
  console.log(kurz(await messen(A, `${WIN} [data-view="craft"]`)));
  await A.page.keyboard.press('Escape');
  console.log(A.logs.slice(0, 5), B.logs.slice(0, 5));
} catch (e) { console.log('FEHLER', e.stack.slice(0, 900)); }
await closeAll(b); process.exit(0);
