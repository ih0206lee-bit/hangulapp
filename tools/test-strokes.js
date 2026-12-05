#!/usr/bin/env node
/* 획 시험: 글자의 획 하나만 빼고 나머지를 다 쓰면 완료되면 안 됩니다. (예: 자에서 ㅏ의 가로획을 빼면 통과 못 해야 함)
   사용: node tools/test-strokes.js 자,책,물   (Playwright 필요) */
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), mime = { js: 'text/javascript', html: 'text/html', css: 'text/css' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); } }); });
srv.listen(8089, async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 390, height: 700 } }); await pg.route('**/hangulapp-data/**', (r) => r.abort());
  await pg.goto('http://localhost:8089/'); await pg.waitForTimeout(700); await pg.evaluate(() => { const o = window.setTimeout.bind(window); window.setTimeout = (f, t, ...a) => (t >= 1000 ? 0 : o(f, t, ...a)); });
  let ng = 0, n = 0;
  for (const ch of process.argv[2].split(',')) {
    const st = await pg.evaluate((ch) => syllPieces(ch).flatMap((p) => p.strokes.map((s) => [p.role + p.j, s])), ch);
    for (let skip = 0; skip < st.length * 2; skip++) { const part = skip >= st.length, si = skip % st.length; const len = st[si][1].reduce((a, q, k, A) => a + (k ? Math.hypot(q[0] - A[k - 1][0], q[1] - A[k - 1][1]) : 0), 0); if (part && len < 25) continue; // 아주 짧은 획은 일부만 쓰는 시험 생략 // 앞쪽 st.length번은 획을 아예 빼고, 뒤쪽은 그 획을 앞 45%만 씀(예: ㄹ을 ㄱ 정도만)
      await pg.evaluate((ch) => { W = { w: [ch, '🐶', 1], i: 0 }; go('wwrite', null, false); }, ch); await pg.waitForTimeout(250);
      const r = await (await pg.$('#cv')).boundingBox();
      for (let i = 0; i < st.length; i++) { if (i === si && !part) continue; let pts = st[i][1]; if (i === si && part) { const L = []; let tot = 0; for (let k = 1; k < pts.length; k++) { const l = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); L.push(l); tot += l; } let acc = 0; const cut = [pts[0]]; for (let k = 1; k < pts.length; k++) { if (acc + L[k - 1] > tot * 0.45) { const t = (tot * 0.45 - acc) / L[k - 1]; cut.push([pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * t, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * t]); break; } acc += L[k - 1]; cut.push(pts[k]); } pts = cut; } await pg.mouse.move(r.x + pts[0][0] * r.width / 100, r.y + pts[0][1] * r.height / 100); await pg.mouse.down(); for (const q of pts.slice(1)) await pg.mouse.move(r.x + q[0] * r.width / 100, r.y + q[1] * r.height / 100, { steps: 10 }); await pg.mouse.up(); }
      const d = await pg.$eval('#cv', (e) => [e.dataset.cov, e.dataset.done || '']); n++;
      if (d[1]) { ng++; console.log(`  ✗ ${ch}: ${si + 1}번째 획(${st[si][0]})을 ${part ? '45%만' : '빼고'} 썼는데 완료됨 (cov ${d[0]})`); } else console.log(`  ✓ ${ch}: ${si + 1}번째 획(${st[si][0]}) ${part ? '45%만 쓰면' : '빼면'} 완료 안 됨 (cov ${d[0]})`);
    }
  }
  console.log(ng ? `\n결과: 실패 ${ng}/${n}` : `\n결과: 모두 통과 (${n}건)`); await b.close(); srv.close(); process.exit(ng ? 1 : 0);
});
