import * as M from '../../../../../assets/js/os/store/apps/glimmer/audio/music.js';
import { SOUNDS, LOOPS, renderSound } from '../../../../../assets/js/os/store/apps/glimmer/audio/sounds.js';
const PADS=['pad','drone','choir','strings'];
for(let i=0;i<3;i++) M.renderNote('strings',60,48000,6);
// Anteil der Energie oberhalb 11 kHz je Flaeche: Differenz zum tiefpassgefilterten Signal grob ueber DFT-Stichprobe
const hi=(a,sr)=>{const N=4096,o=a.length>>1;let lo=0,h=0;for(let k=1;k<N/2;k+=3){let r=0,im=0;for(let n=0;n<N;n++){const w=0.5-0.5*Math.cos(2*Math.PI*n/N),p=2*Math.PI*k*n/N;r+=a[o+n]*w*Math.cos(p);im-=a[o+n]*w*Math.sin(p);}const e=r*r+im*im;(k*sr/N>11000)?h+=e:lo+=e;}return 10*Math.log10(h/(lo+h)+1e-12);};
for(const t of [...PADS,'bass','piano','felt','harp','flute','bell','celesta','glass']) for(const midi of [50,72]){const q=(sr)=>{const s=performance.now();const a=M.renderNote(t,midi,sr,6);return [performance.now()-s,a];};q(48000);q(24000);const [m48,a]=q(48000),[m24,b]=q(24000);console.log(t,midi,'48k',m48.toFixed(0)+'ms',(a.length*4/1048576).toFixed(2)+'MB','24k',m24.toFixed(0)+'ms','ueber 11 kHz',hi(a,48000).toFixed(0)+' dB');}
for(const cfg of ['48','24 Fläche']) {console.log('--',cfg);
for(const place of M.SCENES){const s={place,season:'spring'},st=M.styleOf(s),sc=M.createScore(M.sceneSeed(s),st),spb=60/st.bpm;const m=new Map();let first=0,ms1=0;
 for(let t=0,i=0;t<600;t+=8*spb,i++)for(const n of sc.next().notes){const tb=n.part==='lead'?st.lead:n.part==='pad'?st.pad??'pad':n.part==='bass'?st.bass??'bass':n.timbre,k=tb+n.midi+(PADS.includes(tb)?n.len:'');if(m.has(k))continue;const sr=cfg==='48'||!PADS.includes(tb)?48000:24000;const z=performance.now(),a=M.renderNote(tb,n.midi,sr,n.len*spb),e=performance.now()-z;m.set(k,a.length*4);if(!i)ms1+=e;}
 console.log(place,'erste Phrase',ms1.toFixed(0),'ms','10 min',([...m.values()].reduce((x,y)=>x+y,0)/1048576).toFixed(1),'MB');}}
let b=0,z=performance.now();for(const n of SOUNDS)b+=renderSound(n,48000).length*4;console.log('alle Klänge',(performance.now()-z).toFixed(0),'ms',(b/1048576).toFixed(1),'MB',SOUNDS.length);
let f=0;for(let t=0;t<1;t++){} 
