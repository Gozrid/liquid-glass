const R='../../../../../../assets/js/os/store/apps/glimmer/';
const c=await import(R+'content/catalog.js'),f=await import(R+'content/farm.js'),r=await import(R+'content/recipes.js'),b=await import(R+'content/blocks.js'),p=await import(R+'content/people/index.js'),cr=await import(R+'content/creatures.js'),l=await import(R+'content/lore.js'),k=await import(R+'content/looks.js'),i=await import(R+'content/items.js'),u=await import(R+'content/people/unlocks.js');
const kinds={};f.CROPS.forEach(x=>{const n=x.tree?'Obstbaum':x.glimmer?'Glimmerpflanze':x.kind;kinds[n]=(kinds[n]||0)+1});
console.log('Pflanzen',f.CROPS.length,kinds);
const food=i.ITEMS.filter(x=>x.kind==='food');console.log('Gerichte',food.length,'mit Stärke',food.filter(x=>x.buff).length);
console.log('Rezepte',r.RECIPES.length,'je Station',Object.fromEntries([null,...Object.values(r.STATIONS).map(s=>s.id)].map(s=>[s??'Hand',r.recipesAt(s).length])));
console.log('Blöcke',b.BLOCKS.length-1,'abbaubar',b.BLOCKS.filter(x=>x.breakable).length);
console.log('Kapitel',Object.keys(c.STORY_CHAPTERS),'Schritte',Object.values(c.STORY_CHAPTERS).map(x=>x.steps.length));
let w=0;for(const ch of Object.values(c.STORY_CHAPTERS))for(const s of ch.steps)for(const t of Object.values(s.text))w+=t.split(/\s+/).length;console.log('Wörter Kapiteltexte',w);
console.log('Bewohner',p.PEOPLE.length,'Feste',p.FESTIVALS.length,'Wesen',cr.CREATURES.length,'Wächter',Object.keys(cr.GUARDIANS).length,'Waffen',cr.WEAPONS.length,'Tiere',f.ANIMALS.length,'Glimmerwesen',f.PETS.length,'Inschriften',l.LORE.length,'Läden',Object.keys(r.SHOPS).length);
const used=new Set(r.RECIPES.flatMap(x=>Object.keys(x.in)));const wanted=new Set(p.PEOPLE.flatMap(x=>[x.gift.itemId,x.quest.request.itemId]).concat(p.SIDE_STORIES.flatMap(s=>s.steps.filter(t=>t.request).map(t=>t.request.itemId))));const buys=new Set(Object.values(r.SHOPS).flatMap(s=>s.sell.map(o=>o.itemId)));
for(const x of f.CROPS){const it=x.produce;console.log(x.name.padEnd(16),'Rezept',used.has(it)?'ja':'NEIN','Dorfwunsch',wanted.has(it)?'ja':'nein','Laden kauft',buys.has(it)?'ja':'nein')}
console.log('Ruf-Freischaltungen',u.FRIEND_UNLOCKS.length);
console.log('gesperrte Rezepte', r.RECIPES.length, u.FRIEND_UNLOCKS.filter(x=>x.kind==='recipe').flatMap(x=>x.recipes));
