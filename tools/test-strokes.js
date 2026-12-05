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
    for (let skip = 0; skip < st.length; skip++) {
      await pg.evaluate((ch) => { W = { w: [ch, '🐶', 1], i: 0 }; go('wwrite', null, false); }, ch); await pg.waitForTimeout(250);
      const r = await (await pg.$('#cv')).boundingBox();
      for (let i = 0; i < st.length; i++) { if (i === skip) continue; const pts = st[i][1]; await pg.mouse.move(r.x + pts[0][0] * r.width / 100, r.y + pts[0][1] * r.height / 100); await pg.mouse.down(); for (const q of pts.slice(1)) await pg.mouse.move(r.x + q[0] * r.width / 100, r.y + q[1] * r.height / 100, { steps: 10 }); await pg.mouse.up(); }
      const d = await pg.$eval('#cv', (e) => [e.dataset.cov, e.dataset.done || '']); n++;
      if (d[1]) { ng++; console.log(`  ✗ ${ch}: ${skip + 1}번째 획(${st[skip][0]})을 빼고 썼는데 완료됨 (cov ${d[0]})`); } else console.log(`  ✓ ${ch}: ${skip + 1}번째 획(${st[skip][0]}) 빼면 완료 안 됨 (cov ${d[0]})`);
    }
  }
  console.log(ng ? `\n결과: 실패 ${ng}/${n}` : `\n결과: 모두 통과 (${n}건)`); await b.close(); srv.close(); process.exit(ng ? 1 : 0);
});
