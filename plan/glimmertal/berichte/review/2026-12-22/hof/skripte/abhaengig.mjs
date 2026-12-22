// Woher kommt jede Ware, wozu dient sie? Quellen: Start, Kiste, Läden, Rezepte (bis zum Fixpunkt), Ernte, Tiere, Orte und Wildnis, Beute, Geschenke.
import { readFileSync } from 'node:fs';
import { mod } from '../../../../../tests/lib.mjs';
import { R, F, I, U, CB, blocks } from './welt.mjs';
const cat = await import(mod('glimmer/content/catalog.js')), wild = await import(mod('glimmer/sim/wild.js')), people = await import(mod('glimmer/content/people/index.js'));
const src = {}, q = (id, s) => ((src[id] ??= new Set()).add(s));
for (const [k] of Object.entries({ ...cat.WORLD.startItems, ...cat.WORLD.kit.each, ...cat.WORLD.kit.shared })) q(k, 'Start');
for (const k of R.CATALOG) q(k, 'Kiste');
for (const [p, s] of Object.entries(R.SHOPS)) for (const o of s.buy) q(o.itemId, `${p}${o.requiredReputation ? '(' + o.requiredReputation + ')' : ''}${o.finale ? ' nach Finale' : ''}`);
const orte = [...Object.values(cat.PLACES), ...cat.REGIONS.map((r) => r.place)];
for (const p of orte) for (const id of new Set(p.cells.map((c) => p.palette[c[3]]))) if (blocks.list[blocks.index[id]].breakable) q(id, 'Ort ' + p.id);
const feat = readFileSync(new URL(mod('glimmer/world/features.js'))).toString(); for (const m of feat.matchAll(/'(block\.[a-z_]+)'/g)) if (blocks.list[blocks.index[m[1]]]?.breakable) q(m[1], 'Wildnis');
for (let s = 0; s < 40; s++) for (let x = 0; x < 40; x++) for (const [id] of wild.cacheLoot(s, [x * 3, 10, x])) q(id, 'Schatzkiste');
for (const u of U.FRIEND_UNLOCKS) for (const id of Object.keys(u.items ?? {})) q(id, `Geschenk ${u.id}`);
q('item.glimmer.funke', 'Schatten');
for (const c of F.CROPS) if (src[c.seed]) q(c.produce, 'Ernte'); for (const a of F.ANIMALS) if (src[a.item]) q(a.product, 'Tier'); q(F.HONEY, 'Bienen');
for (let go = true; go;) { go = false; for (const r of R.RECIPES) if (Object.keys(r.in).every((k) => src[k])) for (const k of Object.keys(r.out)) if (!src[k]?.has('Rezept ' + (r.station ?? 'Hand'))) { q(k, 'Rezept ' + (r.station ?? 'Hand')); go = true; } }
const txt = JSON.stringify(people) + readFileSync(new URL(mod('glimmer/content/people/folgejahr.js'))) + ['altwald', 'daemmermoor', 'finale', 'folgejahr', 'kammgebirge', 'prolog', 'spiegelsee'].map((k) => readFileSync(new URL(mod(`glimmer/content/chapters/${k}.js`)))).join('');
const nutzen = (id) => [R.RECIPES.some((r) => id in r.in) && 'Zutat', I.itemDef(id)?.sell && 'Verkauf', txt.includes(id) && 'Dorf/Geschichte', F.cropOfSeed(id) && 'säen', ['tool', 'food', 'animal', 'feed'].includes(I.itemDef(id)?.kind) && 'benutzen', id.startsWith('item.wear') && 'anziehen', id === F.FERTILIZER && 'düngen', id.startsWith('block.') && 'bauen'].filter(Boolean);
const alle = [...I.ITEMS.map((i) => i.id), ...blocks.list.filter((b) => b.breakable).map((b) => b.id)];
console.log('Waren und abbaubare Blöcke:', alle.length, '· ohne Quelle:', alle.filter((id) => !src[id]).map((id) => id).join(', ') || 'keine');
console.log('ohne Nutzen:', alle.filter((id) => !nutzen(id).length).join(', ') || 'keine');
console.log('Rezepte ohne Weg:', R.RECIPES.filter((r) => !Object.keys(r.in).every((k) => src[k])).map((r) => r.id).join(', ') || 'keine');
const zutat = new Set(R.RECIPES.flatMap((r) => Object.keys(r.in))), laden = new Set(Object.values(R.SHOPS).flatMap((s) => s.sell.map((o) => o.itemId)));
for (const c of F.CROPS) if (!zutat.has(c.produce)) console.log(`Ernte ohne Rezept: ${I.itemDef(c.produce).name}${laden.has(c.produce) ? '' : ' · kein Laden kauft sie'}${txt.includes(c.produce) ? ' · im Dorf gefragt' : ''}`);
console.log('nur eine Quelle:'); for (const id of alle) if (src[id]?.size === 1 && !/wear|seed|food|wool_|plaster_|shingle_/.test(id)) console.log('  ', (I.itemDef(id)?.name ?? blocks.list[blocks.index[id]].name).padEnd(24), [...src[id]].join(), '→', nutzen(id).join(', '));
console.log('Hacken:', R.TOOLS.filter((t) => t.kind === 'hoe').map((t) => `${t.tier}: Kraft ${t.energy}, Felder ${t.power}`).join(' · '));
