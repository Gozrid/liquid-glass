// Rechenzeit und Speicher der Töne, ohne Ausgabe (Node). Aufruf: node klang.mjs
const G='../../../../../../assets/js/os/store/apps/glimmer/';
const M=await import(G+'audio/music.js'), S=await import(G+'audio/sounds.js');
const os=await import('node:os'); console.log('Last',os.loadavg().map(x=>x.toFixed(1)).join(' '));
S.SOUNDS.forEach(n=>S.renderSound(n,48000)); M.renderNote('pad',50,48000,6); M.renderNote('pad',50,48000,6);
const PADS=new Set(['pad','drone','choir','strings']);
for(const place of M.SCENES){
  const s={place,season:'spring',weather:'sun',night:false}, st=M.styleOf(s), sc=M.createScore(M.sceneSeed(s),st), spb=60/st.bpm;
  const seen=new Map(); let bytes=0, max=0,maxK='', phraseMs=[], t=0, at={};
  for(let i=0;i<Math.ceil(1800/(8*spb));i++){ let ms=0;
    for(const n of sc.next().notes){
      const tb=n.part==='lead'?st.lead:n.part==='pad'?st.pad??'pad':n.part==='bass'?st.bass??'bass':n.timbre, dur=n.len*spb;
      const k=`${tb}|${n.midi}|${PADS.has(tb)?dur.toFixed(2):''}`; if(seen.has(k)) continue;
      const a=performance.now(), d=M.renderNote(tb,n.midi,48000,dur), e=performance.now()-a; seen.set(k,1); bytes+=d.length*4; ms+=e; if(e>max){max=e;maxK=k+` ${(d.length/48000).toFixed(1)} s`;}
    } phraseMs.push(ms); t+=8*spb; for(const m of [120,600]) if(t>=m&&!at[m]) at[m]=(bytes/1048576).toFixed(1);
  }
  console.log(place.padEnd(14),`bpm ${st.bpm} erste Phrase ${phraseMs[0].toFixed(0)} ms, teuerste spätere ${Math.max(...phraseMs.slice(1)).toFixed(0)} ms, längster Ton ${max.toFixed(0)} ms (${maxK}), Puffer nach 2/10/30 min: ${at[120]}/${at[600]}/${(bytes/1048576).toFixed(1)} MB, ${seen.size} Töne`);
}
let r=[]; for(const n of S.SOUNDS){const a=performance.now(),d=S.renderSound(n,48000);let pk=0,sq=0;for(const v of d){pk=Math.max(pk,Math.abs(v));sq+=v*v;} r.push([n,performance.now()-a,d.length/48000,pk,Math.sqrt(sq/d.length)]);}
r.sort((a,b)=>b[1]-a[1]); console.log('Klänge ms/s/Spitze/Effektiv:\n'+r.map(x=>`${x[0]} ${x[1].toFixed(1)} ms ${x[2].toFixed(2)} s ${x[3].toFixed(2)} ${x[4].toFixed(3)}`).join('\n'));
