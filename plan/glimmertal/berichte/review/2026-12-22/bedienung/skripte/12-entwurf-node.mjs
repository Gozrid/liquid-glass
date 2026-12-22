// Node: Entwurf nach mehr als 500 Änderungen und 500-mal Zurücknehmen; Zahl der Rezepte je Station; Ladenangebote
const R = new URL('../../../../../../../assets/js/os/store/apps/glimmer/', import.meta.url).href;
const { createDraft } = await import(R+'builder/draft.js'); const cat = await import(R+'content/catalog.js'); const place=(await import(R+'content/places/weidenhang.js')).default;
const APPLY=1; const blocks=cat.blockTable(); const d=createDraft(place,blocks);
const p0=d.anchors()[0].pos; const c0=place.cells?.length; for(let i=0;i<600;i++) d.apply({cells:[{pos:[3,12,3].map((v,k)=>k===0?i%30:k===2?Math.floor(i/30)%30:12),blockId:"block.plank"}]}); console.log("dirty nach 600",d.dirty); for(let i=0;i<500;i++) d.undo(); console.log("nach 500 undo: dirty",d.dirty,"canUndo",d.canUndo,"Planke noch da",d.blockAt([0,12,0]));
const rec=await import(R+'content/recipes.js'); console.log(Object.keys(rec).join(' '));
const list=rec.RECIPES; const by={}; for(const r of Array.isArray(list)?list:Object.values(list)) by[r.station??'hand']=(by[r.station??'hand']||0)+1; console.log(by);
const it=await import(R+'content/items.js'); console.log('Gegenstände',Object.keys(it.ITEMS).length,'Blöcke',blocks.list.length);
