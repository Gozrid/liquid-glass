import re,pathlib
G=pathlib.Path(__file__).parent/'baum/assets/js/os/store/apps/glimmer'
def sub(f,pairs):
    t=(G/f).read_text()
    for a,b in pairs:
        assert t.count(a)>=1,(f,a); t=t.replace(a,b)
    (G/f).write_text(t)
c=G/'content/creatures.js'; t=c.read_text()
for v in ('20','70','25','140'): t=re.sub(r"(item\.weapon\.[^\n]*kind: 'tool'), sell: %s"%v,r'\1',t)
c.write_text(t)
r='content/recipes.js'
new=[('radish_salad','Radieschensalat',None,{'radish':2,'lettuce':1},None),('pea_soup','Erbsensuppe','stove',{'pea':4,'potato':1},None),
('rhubarb_cake','Rhabarberkuchen','oven',{'rhubarb':2,'@flour':1,'@egg':1},None),('cucumber_salad','Gurkensalat',None,{'cucumber':2,'tomato':1},None),
('stuffed_peppers','Gefüllte Paprika','stove',{'pepper':2,'@food.goat_cheese':1},('stamina',7200)),('blueberry_pancakes','Heidelbeerpfannkuchen','stove',{'blueberry':3,'@flour':1,'@egg':1},None),
('melon_bowl','Melonenschale',None,{'melon':1,'mint':1},('speed',6000)),('onion_tart','Zwiebelkuchen','oven',{'onion':2,'@flour':1,'@egg':1},None),
('parsnip_soup','Pastinakensuppe','stove',{'parsnip':2,'thyme':1},None),('sage_potatoes','Salbeikartoffeln','stove',{'potato':2,'sage':2},None),
('spinach_pie','Spinatstrudel','oven',{'spinach':2,'@flour':1,'@milk.goat':1},('stamina',4800)),('brussels_gratin','Rosenkohlauflauf','oven',{'brussels':2,'@milk.cow':1},None),
('cherry_cake','Kirschkuchen','oven',{'cherry':3,'@flour':1,'@egg':1},None),('pear_compote','Birnenkompott','stove',{'pear':2,'@honey':1},None),
('apple_pie','Apfelkuchen','oven',{'apple':3,'@flour':1,'@egg':1},None),('chamomile_tea','Kamillentee','stove',{'chamomile':4},None),
('lavender_honey','Lavendelhonig',None,{'lavender':1,'@honey':1},None),('moon_tea','Mondtee','stove',{'moonherb':3},('light',7200)),
('glimmer_jam','Glimmermarmelade','stove',{'glimmerberry':2,'@honey':1},('light',9600)),('star_lemonade','Sternenlimonade',None,{'starlily':1,'mint':1,'@honey':1},('speed',9600))]
farm=(G/'content/farm.js').read_text(); sell={}
for m in re.finditer(r"^  \['(\w+)', '[^']+', '[^']+', \[[^\]]+\], \[[^\]]+\], '\w+', (?:\[[^\]]+\]|ALL_YEAR|GROWING), \d+, \d+, \d+, \d+, (\d+)",farm,re.M): sell[m[1]]=int(m[2])
sell.update({'@flour':18,'@egg':10,'@milk.cow':30,'@milk.goat':28,'@honey':45,'@wool':75,'@food.goat_cheese':85}); assert len(sell)==47,len(sell)
rows=[]
for i,n,s,inp,b in new:
    v=sum(sell[k]*c for k,c in inp.items()); p=5*round(1.4*v/5); e=round(.38*v+6)
    js=', '.join("'%s': %d"%('item.'+k[1:] if k[0]=='@' else 'item.crop.'+k,c) for k,c in inp.items())
    rows.append(f"  dishRow('{i}', '{n}', [200, 180, 120], {e}, {p}, {repr(s) if s else 'null'}, {{ {js} }}{', '+str(list(b)) if b else ''}),")
    print(i,n,'Zutaten',v,'Verkauf',p,'Energie',e,s,inp,b)
t=(G/r).read_text(); mark="[crop7('cabbage')]: 1, [crop7('beet')]: 1 }),\n"; assert mark in t
t=t.replace(mark,mark+'\n'.join(rows)+'\n'); (G/r).write_text(t)
sub(r,[("{ sell: 30 }),\n  // Gerichte","{ sell: 18 }),\n  // Gerichte"),("'material', { sell: 150 }","'material', { sell: 60 }")])
def dish(i,e,s):   # Energie und Verkauf eines vorhandenen Gerichts
    t=(G/r).read_text()
    t,n=re.subn(rf"(food\('{i}', '[^']+', \[[^\]]+\], )\d+, \d+\)",rf"\g<1>{e}, {s})",t)
    t,m=re.subn(rf"(dishRow\('{i}', '[^']+', \[[^\]]+\], )\d+, \d+,",rf"\g<1>{e}, {s},",t); assert n+m==1,i
    (G/r).write_text(t)
for a in [('bread',20,60),('sunflower_bread',33,120),('corn_bread',43,135),('pumpkin_bread',52,165),('potato_pancake',22,70),('honey_milk',35,100),('sauerkraut',39,115),('strawberry_cake',36,110),('leek_pie',52,190),('honey_cake',34,120),('sunflower_cookies',43,155),('cheese_bread',45,165)]: dish(*a)
sub(r,[("offer(F('corn_bread'), 120)","offer(F('corn_bread'), 160)"),("48], 69, 230","48], 60, 230")] if False else [("offer(F('corn_bread'), 120)","offer(F('corn_bread'), 160)"),(", 69, 230,",", 60, 230,")])
f='sim/farm.js'
sub(f,[("function flowersNear(fields, pos) {\n  let n = 0;","function flowersNear(fields, pos, used) {\n  const free = [];"),
("    if (stageOf(def, f.crop.days) >= 2) n++;\n  }\n  return n;","    if (stageOf(def, f.crop.days) >= 2 && !used.has(f)) free.push(f);\n  }\n  if (free.length < HIVE_FLOWERS) return false;\n  for (const f of free.slice(0, HIVE_FLOWERS)) used.add(f);\n  return true;"),
("  for (const key of keys) {\n    const h = hives[key]","  const used = new Set();\n  for (const key of keys) {\n    const h = hives[key]"),
("flowersNear(flowersBefore, h.pos) >= HIVE_FLOWERS","flowersNear(flowersBefore, h.pos, used)")])
