// Platz um jede Wächtermarke: # fest in Fuß- oder Kopfhöhe, . Boden, ~ Wasser, Leerzeichen Abgrund, W Marke
const W=new URL('../../../../../plan/glimmertal/berichte/review/2026-12-22/welt/basis.mjs', import.meta.url).pathname;
const { build, at, blocks } = await import(W); const w = build(20261202);
const gates = { spiegelsee: 1, kammgebirge: 1, daemmermoor: 1, himmelsinseln: 1 };
for (const [p, a] of [['altwald','waechter'],['spiegelsee','waechter'],['kammgebirge','waechter'],['daemmermoor','waechterin'],['himmelsinseln','waechter']]) { const m = w.world.anchors().find((q) => q.placeId === p && q.id === a).pos; console.log(p, a, m);
  for (let z = m[2] - 10; z <= m[2] + 10; z++) { let s = ''; for (let x = m[0] - 12; x <= m[0] + 12; x++) { const id = (y) => blocks.list[w.ids[at(x, y, z)]]; const y = m[1]; s += x === m[0] && z === m[2] ? 'W' : id(y).solid || id(y + 1).solid ? (id(y).solid && !id(y+1).solid && !id(y+2).solid ? '+' : '#') : id(y).id.includes('water') || id(y - 1).id.includes('water') ? '~' : id(y - 1).solid ? '.' : id(y-2).solid ? ',' : ' '; } console.log(s); } }
