// Summe aller Musikpuffer, wenn jeder Ort in jeder Jahreszeit 10 Minuten erklingt (48 kHz, 32 Bit). Aufruf: node puffer.mjs
import * as M from '../../../../../../assets/js/os/store/apps/glimmer/audio/music.js';
const PADS=new Set(['pad','drone','choir','strings']), len=new Map(), keys=new Map(); let line='';
for(const season of ['spring','summer','autumn','winter']){ for(const place of M.SCENES){ const s={place,season}, st=M.styleOf(s), sc=M.createScore(M.sceneSeed(s),st), spb=60/st.bpm;
 for(let t=0;t<600;t+=8*spb) for(const n of sc.next().notes){ const tb=n.part==='lead'?st.lead:n.part==='pad'?st.pad??'pad':n.part==='bass'?st.bass??'bass':n.timbre, d=n.len*spb, k=`${tb}|${n.midi}|${PADS.has(tb)?d.toFixed(2):''}`;
  if(!keys.has(k)){ const lk=tb+(PADS.has(tb)?d.toFixed(2):''); if(!len.has(lk)) len.set(lk,M.renderNote(tb,60,8000,d).length*6*4); keys.set(k,len.get(lk)); } } }
 line+=`bis Ende ${season}: ${([...keys.values()].reduce((a,b)=>a+b,0)/1048576).toFixed(0)} MB, ${keys.size} Töne\n`; } console.log(line);
