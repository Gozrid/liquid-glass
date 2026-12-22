const g='/Users/fsenftleben/Projekte/Privat/Fable5_2Test/assets/js/os/store/apps/glimmer/';
const {default:pl,HIMMELSINSELN_ORIGIN:O}=await import(g+'content/places/himmelsinseln.js');
const {validatePlace}=await import(g+'place-format.js');
const {createBlocks}=await import(g+'content/blocks.js');
const {terrainHeight}=await import(g+'world/terrain.js');const {WORLD}=await import(g+'content/catalog.js');
const at=new Map(pl.cells.map(([x,y,z,i])=>[[x+O[0],y+O[1],z+O[2]].join(),pl.palette[i]]));
const add=new Map();const C=[62,-54];
const put=(x,y,z,m)=>{const k=[x,y,z].join();if(at.has(k)&&at.get(k)!=='block.cloud')return false;if(!at.has(k)||at.get(k)==='block.cloud'){add.set(k,m);return true;}};
const DIRS=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
let veins=0;
for(let y=12;y<=50;y++){
  const r=y>=36?2.3:2.3+(36-y)*0.06;
  for(let dz=-6;dz<=6;dz++)for(let dx=-6;dx<=6;dx++)if(dx*dx+dz*dz<=r*r)put(C[0]+dx,y,C[1]+dz,'log');
  const reach=Math.min(6,r+Math.max(0,36-y)*0.2);
  DIRS.forEach(([ax,az],i)=>{const len=i<4?1:Math.SQRT2;let last=null;for(let n=1;n*len<=reach;n++){put(C[0]+ax*n,y,C[1]+az*n,'log');last=[C[0]+ax*n,y,C[1]+az*n];}
   if(i<4&&last)veins+=put(...last,'crown_dim')?1:0;});
}
console.log('neue Zellen',add.size,'Adern',veins);
const b=createBlocks();const cells=pl.cells.map(c=>[...c]).filter(([x,y,z])=>!add.has([x+O[0],y+O[1],z+O[2]].join()));
for(const [k,m] of add){const [x,y,z]=k.split(',').map(Number);cells.push([x-O[0],y-O[1],z-O[2],pl.palette.indexOf('block.'+m)]);}
cells.sort((a,b)=>a[1]-b[1]||a[2]-b[2]||a[0]-b[0]);
const v=validatePlace({format:1,id:pl.id,size:[...pl.size],palette:[...pl.palette],cells,anchors:pl.anchors.map(a=>({...a,pos:[...a.pos]}))},b);
console.log('Ortsformat gültig, Zellen',v.cells.length);
for(const s of [1,2,3]){const h=terrainHeight({seed:s*7919,generator:2,bounds:WORLD.bounds},62,-54);console.log('Startwert',s*7919,'Boden',h,'sichtbare Adern',[...add].filter(([k,m])=>m==='crown_dim'&&Number(k.split(',')[1])>h).length);}
for(const y of [48,40,30,24,14]){console.log('y',y);for(let z=-60;z<=-48;z++)console.log([...Array(13)].map((_,i)=>{const m=add.get([56+i,y,z].join())??at.get([56+i,y,z].join());return !m?'.':m==='log'||m==='block.log'?'#':m==='crown_dim'?'o':'~';}).join(''));}
