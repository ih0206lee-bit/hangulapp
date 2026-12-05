const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),p=require('path');
const root='/home/user/hangulapp';const K=+process.argv[2],N=+process.argv[3];
const s=http.createServer((q,r)=>{let f=p.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});r.end(d);}});}).listen(8100+K,async()=>{
const b=await chromium.launch();const pg=await b.newPage();await pg.goto(`http://localhost:${8100+K}/_opt.html`);await pg.evaluate(()=>document.fonts.load('100px Jua','가'));await pg.waitForTimeout(500);
await pg.addScriptTag({content:fs.readFileSync('/tmp/opt/core.js','utf8')+fs.readFileSync('/tmp/opt/core2.js','utf8')});
const lim=process.argv[4]?+process.argv[4]:1e9;
const res=await pg.evaluate(([K,N,lim])=>{const all=allSyl().filter((_,i)=>i%N===K).slice(0,lim);return all.map(optOne).filter(Boolean);},[K,N,lim]);
fs.writeFileSync(`/tmp/opt/res_${K}.json`,JSON.stringify(res));console.log('done',K,res.length);await b.close();s.close();});
