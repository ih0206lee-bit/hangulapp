#!/usr/bin/env node
'use strict';
/* 화면 시험: 실제 앱을 브라우저(Playwright)로 열어서 확인합니다.
   1) 단어 쓰기에 나오는 모든 글자가 폰트로 제대로 그려지는지(비어 있거나 칸을 벗어나지 않는지)
   2) 글자를 일부만 칠하면 완료되지 않고, 전부 칠하면 완료되는지
   사용: node tools/test-render.js [content.json 경로]    (Playwright 필요: npm i playwright) */
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), mime = { js: 'text/javascript', html: 'text/html', css: 'text/css', json: 'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); } }); });
srv.listen(8095, async () => {
  let fail = 0; const bad = (m) => { fail++; console.log('  ✗ ' + m); };
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 390, height: 700 } }); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.route('**/hangulapp-data/**', (r) => r.abort()); await pg.goto('http://localhost:8095/'); await pg.waitForTimeout(800);
  console.log('① 모든 단어 글자가 폰트로 그려지는지');
  const probs = await pg.evaluate(async () => {
    await document.fonts.load('100px Jua', '가'); const out = [], seen = new Set();
    for (const w of WORDS) for (const ch of w[0]) { if (seen.has(ch)) continue; seen.add(ch);
      const c = document.createElement('canvas'); c.width = c.height = 200; const x = c.getContext('2d'); x.font = '180px Jua'; x.textAlign = 'center'; x.fillText(ch, 100, 160);
      const d = x.getImageData(0, 0, 200, 200).data; let n = 0, x0 = 200, x1 = 0, y0 = 200, y1 = 0; for (let i = 0; i < 40000; i++) if (d[i * 4 + 3] > 100) { n++; const X = i % 200, Y = (i / 200) | 0; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
      if (n < 300) out.push(`${ch}: 폰트에 글자가 없음`); else if (x1 - x0 < 60 || y1 - y0 < 50) out.push(`${ch}: 너무 작게 그려짐`); }
    return [out, seen.size];
  });
  probs[0].forEach(bad); console.log(`  글자 ${probs[1]}개 확인`);
  console.log('② 칠하기 동작');
  for (const w of ['개', '물', '책', '너구리']) {
    await pg.evaluate((w) => { const i = WORDS.findIndex((x) => x[0] === w); if (i < 0) return; W = { w: WORDS[i], i: 0 }; go('wwrite', null, false); }, w); await pg.waitForTimeout(900);
    const cv = await pg.$('#cv'); if (!cv) { bad(w + ': 화면이 열리지 않음'); continue; } const r = await cv.boundingBox();
    const sweep = async (x0, x1) => { let dir = 1; for (let y = 8; y <= 94; y += 5) { const a = dir > 0 ? x0 : x1, c = dir > 0 ? x1 : x0; await pg.mouse.move(r.x + a * r.width / 100, r.y + y * r.height / 100); await pg.mouse.down(); await pg.mouse.move(r.x + c * r.width / 100, r.y + y * r.height / 100, { steps: 6 }); await pg.mouse.up(); dir = -dir; } };
    await sweep(4, 44); const half = await cv.evaluate((e) => e.dataset.done || ''); if (half) bad(w + ': 절반만 칠했는데 완료됨');
    await sweep(50, 96); const full = await cv.evaluate((e) => e.dataset.done || ''); if (!full) bad(w + ': 전부 칠했는데 완료 안 됨');
    console.log(`  ${w}: 절반→${half ? '완료(오류)' : '진행'} / 전부→${full ? '완료' : '미완료(오류)'}`); await pg.waitForTimeout(3600);
  }
  if (errs.length) bad('화면 오류: ' + errs.join(' | '));
  console.log(fail ? `\n결과: 실패 ${fail}개` : '\n결과: 모두 통과'); await b.close(); srv.close(); process.exit(fail ? 1 : 0);
});
