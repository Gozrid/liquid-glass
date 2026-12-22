import { P } from './basis.mjs';
import { mod } from '../../../../../tests/lib.mjs';
const R = await import(mod('glimmer/content/recipes.js')), F = await import(mod('glimmer/content/farm.js')), S = await import(mod('glimmer/content/shop.js')).catch(() => ({}));
const list = Object.values(R).find((v) => Array.isArray(v) && v[0]?.id) ?? Object.values(R.RECIPES ?? {});
const need = new Map();
for (const p of P.PEOPLE) { need.set(p.gift.itemId, [...(need.get(p.gift.itemId) ?? []), `Geschenk ${p.name}`]); need.set(p.quest.request.itemId, [...(need.get(p.quest.request.itemId) ?? []), `Auftrag ${p.name} ×${p.quest.request.count} (gibt ${p.quest.reward.count} ${p.quest.reward.itemId})`]);
  for (const s of P.sideStoryOf(p.id).steps) if (s.request) need.set(s.request.itemId, [...(need.get(s.request.itemId) ?? []), `Nebengeschichte ${p.name} ×${s.request.count}`]); }
for (const [id, who] of need) {
  const rs = list.filter((r) => JSON.stringify(r.out ?? r.output ?? r.result ?? r.gives ?? r).includes(`"${id}"`)).map((r) => r.id);
  const crop = F.CROPS.find((c) => JSON.stringify(c).includes(`"${id}"`));
  console.log(id, '|', who.join('; '), '| Rezepte:', rs.join(',') || '–', '| Feld:', crop ? crop.id + ' ' + crop.seasons : '–');
}
