#!/usr/bin/env node
'use strict';
/* 단어 추가 도구:  node tools/add-words.js 사과🍎 포도🍇 ...   (단어 바로 뒤에 이모지)
   쓰기 가능 여부·글자 모양을 검사해 통과한 단어만 content.json 에 넣고 tier/version 을 자동 처리합니다.
   content.json 위치: 환경변수 CONTENT 또는 ../hangulapp-data/content.json */
const fs = require('fs'), path = require('path');
const { load, root } = require('./load');
const A = load(); const file = process.env.CONTENT || path.join(root, '..', 'hangulapp-data', 'content.json');
const c = JSON.parse(fs.readFileSync(file, 'utf8')); let added = 0;
for (const arg of process.argv.slice(2)) {
  const m = arg.match(/^([가-힣]+)(\S+)$/); if (!m) { console.log('✗ 형식 오류(단어+이모지): ' + arg); continue; }
  const [, w, emoji] = m;
  if (c.words.some((x) => x.w === w)) { console.log('- 이미 있음: ' + w); continue; }
  const bad = [...w].map((ch) => (!A.syllPieces(ch) ? ch + ': 쓰기 미지원' : A.syllIssues(ch).map((i) => ch + ': ' + i).join(', '))).filter(Boolean);
  if (bad.length) { console.log('✗ ' + w + ' 제외 — ' + bad.join(' / ')); continue; }
  c.words.push({ w, emoji, tier: [...w].some((ch) => (ch.charCodeAt(0) - 0xAC00) % 28) ? 2 : 1 }); added++; console.log('✓ ' + w + emoji);
}
if (added) { c.version = (c.version || 0) + 1; fs.writeFileSync(file, JSON.stringify(c)); console.log(`${added}개 추가, version ${c.version}. 이제 node tools/check.js 후 올려 주세요.`); }
