// Sucht Laubgruppen der Musterwelt ohne angrenzenden Stamm (schwebende Kronen). Aufruf: node krone.mjs
import fs from 'node:fs'; import * as B from '../welt/basis.mjs';
const w=JSON.parse(fs.readFileSync('../../../../tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world','utf8')).world;
const W=B.build(w.seed), n=B.blocks.list.map(b=>b.id), S=192, seen=new Uint8Array(W.ids.length); let hit=0,all=0;
for(let i=0;i<W.ids.length;i++){ if(seen[i]||!/leaves/.test(n[W.ids[i]])) continue; const q=[i]; seen[i]=1; let trunk=0; const c=[]; 
 for(let k=0;k<q.length;k++){const j=q[k];c.push(j);const [x,y,z]=B.cellOf(j);for(const [a,b,d] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const X=x+a,Y=y+b,Z=z+d;if(X<-96||X>=96||Z<-96||Z>=96||Y<0||Y>=64)continue;const t=B.at(X,Y,Z),id=n[W.ids[t]];if(/wood|log|trunk/.test(id))trunk++;else if(/leaves/.test(id)&&!seen[t]){seen[t]=1;q.push(t);}}}
 all++; if(!trunk){hit++; if(hit<9){const p=c.map(B.cellOf);console.log('ohne Stamm',c.length,'Blöcke',p.reduce((m,v)=>m.map((q,i)=>Math.min(q,v[i]))),p.reduce((m,v)=>m.map((q,i)=>Math.max(q,v[i]))));}}}
console.log(all,'Kronen,',hit,'ohne Stamm');
const sum=new Map(); 
// im Blick wild1 (60,34,60)->(80,24,84): Laub in Richtung, Winkel
