window.SZ=100;window.FM={};window.FY=0.79;window.FX=-0.005;
window.optOne=(ch)=>{
  const ps=syllPieces(ch);if(!ps)return null;const base=ps.map(p=>p.box.map(v=>+v.toFixed(1)));const fm=fontMask(ch);
  const roles=ps.map(p=>p.role==='F'),js=ps.map(p=>p.j);
  const build=(bx)=>bx.flatMap((b,i)=>inBox(js[i],b2(b),roles[i])||[]);
  const b2=(b)=>[b[0],b[1],b[2]-b[0],b[3]-b[1]];
  let cur=base.map(b=>[b[0],b[1],b[0]+b[2],b[1]+b[3]]);const orig=cur.map(b=>b.slice());
  const sc=(bx)=>iou(myMask(build(bx),10),fm);let best=sc(cur);const b0=best;
  for(let r=0;r<3;r++){let imp=false;for(let i=0;i<cur.length;i++)for(let j=0;j<4;j++)for(const d of [-6,-3,-1,1,3,6]){const o=cur[i][j],v=o+d;if(Math.abs(v-orig[i][j])>14||v<1||v>99)continue;cur[i][j]=v;const b=cur[i];if(b[2]-b[0]<9||b[3]-b[1]<8){cur[i][j]=o;continue;}const s=sc(cur);if(s>best+1e-4){best=s;imp=true;}else cur[i][j]=o;}if(!imp)break;}
  // 검증
  window.SYLBOX=window.SYLBOX||{};SYLBOX[ch]=cur.map(b=>b2(b));
  const bad=syllIssues(ch);
  if(bad.length){delete SYLBOX[ch];return {ch,b0,b1:b0,box:null,bad:bad[0]};}
  delete SYLBOX[ch];return {ch,b0,b1:best,box:cur.map(b=>b2(b).map(v=>Math.round(v)))};
};
