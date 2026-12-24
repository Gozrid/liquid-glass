// Ein einzelner Browser ohne Fenster: liefert page.mouse unter Zeigerfang auch jenseits des Bildrands Bewegung?
import { launch, closeAll } from '../../tests/lib.mjs';
import http from 'node:http';
const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end('<div id=s style="width:100vw;height:100vh"></div><script>let sum=[0,0];s.onclick=()=>s.requestPointerLock();addEventListener("mousemove",e=>{if(document.pointerLockElement){sum[0]+=e.movementX;sum[1]+=e.movementY}})</script>');}).listen(0,'127.0.0.1');
await new Promise(r=>srv.on('listening',r));
const b=await launch();
try{const p=await (await b.newContext({viewport:{width:1280,height:800}})).newPage();
await p.goto(`http://127.0.0.1:${srv.address().port}/`);
await p.mouse.click(640,400);await p.waitForTimeout(500);
console.log('gefangen',await p.evaluate(()=>!!document.pointerLockElement));
await p.mouse.move(900,400,{steps:13});console.log('nach +260',await p.evaluate(()=>sum));
await p.mouse.move(3640,400,{steps:140});console.log('nach +3000',await p.evaluate(()=>sum));
await p.mouse.move(3640,-600,{steps:50});console.log('hoch -1000',await p.evaluate(()=>sum));
}finally{await closeAll(b);srv.close();}
