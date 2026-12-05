#!/usr/bin/env node
/* 구역 시험: 자음·모음·받침 중 하나만 빼고 쓰면 완료되지 않고, 전부 쓰면 완료되는지 확인.
   사용: node tools/test-regions.js 자,책,물  (Playwright 필요) */
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),p=require('path');
const root=require('path').join(__dirname,'..');const s=http.createServer((q,r)=>{let f=p.join(root,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});r.end(d);}});}).listen(8092,async()=>{
const b=await chromium.launch();const pg=await b.newPage({viewport:{width:390,height:700}});
await pg.route('**/hangulapp-data/**',r=>r.abort());await pg.goto('http://localhost:8092/');await pg.waitForTimeout(800);
await pg.evaluate(()=>{const o=window.setTimeout.bind(window);window.setTimeout=(f,t,...a)=>t>=1000?0:o(f,t,...a);});
const words=await pg.evaluate(()=>[...new Set(WORDS.flatMap(w=>[...w[0]]))]);
const skel=(skip)=>{const G=100,cvv=document.getElementById('cv'),ink=cvv.__ink(),reg=cvv.__reg();let m=new Uint8Array(ink);const N=(i)=>{const x=i%G,y=(i/G)|0;return[m[i-G],m[i-G+1],m[i+1],m[i+G+1],m[i+G],m[i+G-1],m[i-1],m[i-G-1]];};
 let ch=true;while(ch){ch=false;for(let st=0;st<2;st++){const del=[];for(let y=1;y<G-1;y++)for(let x=1;x<G-1;x++){const i=y*G+x;if(!m[i])continue;const n=N(i);const B=n.reduce((a,b)=>a+b,0);if(B<2||B>6)continue;let A=0;for(let k=0;k<8;k++)if(!n[k]&&n[(k+1)%8])A++;if(A!==1)continue;if(st===0){if(n[0]*n[2]*n[4]||n[2]*n[4]*n[6])continue;}else{if(n[0]*n[2]*n[6]||n[0]*n[4]*n[6])continue;}del.push(i);}if(del.length){ch=true;del.forEach(i=>m[i]=0);}}}
 if(skip>=0&&reg)for(let i=0;i<G*G;i++)if(reg[i]===skip)m[i]=0;
 const seen=new Uint8Array(G*G),paths=[];for(let i=0;i<G*G;i++){if(!m[i]||seen[i])continue;const path=[];let cur=i;while(cur>=0){seen[cur]=1;path.push([cur%G,(cur/G)|0]);let nx=-1;const x=cur%G,y=(cur/G)|0;for(const[dx,dy]of[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){const j=(y+dy)*G+x+dx;if(m[j]&&!seen[j]){nx=j;break;}}cur=nx;}if(path.length>2)paths.push(path);}return paths;};

const out=[];const test=process.argv[2].split(',');
for(const ch of test){
 const nreg=await (async()=>{await pg.evaluate(ch=>{W={w:[ch,'🐶',1],i:0};go('wwrite',null,false)},ch);await pg.waitForTimeout(300);return pg.$eval('#cv',e=>{const r=e.__reg();return r?new Set(Array.from(r).filter(v=>v>=0)).size:0});})();
 for(let skip=-1;skip<nreg;skip++){
  await pg.evaluate(ch=>{W={w:[ch,'🐶',1],i:0};go('wwrite',null,false)},ch);await pg.waitForTimeout(250);
  const paths=await pg.evaluate(`(${skel.toString()})(${skip})`);const r=await (await pg.$('#cv')).boundingBox();
  for(const path of paths){const P=path.filter((_,i)=>i%4===0||i===path.length-1);await pg.mouse.move(r.x+P[0][0]*r.width/100,r.y+P[0][1]*r.height/100);await pg.mouse.down();for(const q of P.slice(1))await pg.mouse.move(r.x+q[0]*r.width/100,r.y+q[1]*r.height/100);await pg.mouse.up();}
  let d;try{d=await pg.$eval('#cv',e=>[e.dataset.cov,e.dataset.done||'']);}catch(e){d=['?','1'];}
  const ok=skip<0?!!d[1]:!d[1];out.push((ok?'OK ':'NG ')+ch+(skip<0?' 전부':' 구역'+skip+' 빼고')+' cov='+d[0]+(d[1]?' 완료':' 진행'));
 }}
console.log(out.join('\n'));console.log('NG',out.filter(x=>x.startsWith('NG')).length);await b.close();s.close();});
