#!/usr/bin/env node
'use strict';
/* 검토기: 글자 모양 비율과 content.json 내용을 점검합니다.
   사용:  node tools/check.js [content.json 경로 또는 주소] [--fix]
   - 1) 앱이 만들 수 있는 모든 글자(약 5천 개)의 모양을 점검합니다(획이 겹치거나 너무 붙거나 납작한지 등).
   - 2) content.json 의 자음·모음·단어·친구를 점검합니다. 문제가 있으면 종료 코드 1.
   - --fix: 자음·모음 획을 칸 가운데로 맞추고, 단어 tier(받침 유무)를 자동으로 고쳐 저장합니다. */
const fs = require('fs'), path = require('path');
const { load, root } = require('./load');
const args = process.argv.slice(2), fix = args.includes('--fix'), src = args.find((a) => !a.startsWith('--'));
const DEFAULT_URL = 'https://ih0206lee-bit.github.io/hangulapp-data/content.json';
const sibling = path.join(root, '..', 'hangulapp-data', 'content.json');

(async () => {
  let errors = 0, warns = 0; const E = (m) => { errors++; console.log('  ✗ ' + m); }, W = (m) => { warns++; console.log('  △ ' + m); };
  const A = load();
  console.log('① 글자 모양 점검 (앱이 만들 수 있는 모든 글자)');
  const FINS = ['', ...'ㄱㄲㄴㄷㄹㅁㅂㅅㅆㅇㅈㅊㅋㅌㅍㅎ'], JA = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'; let total = 0; const bad = [];
  for (const c of JA) for (const v of A.JUNG) for (const f of FINS) { const ch = A.compose(c, v, f); if (!A.syllPieces(ch)) continue; total++; const is = A.syllIssues(ch); if (is.length) bad.push(ch + ' ' + is.join(', ')); }
  console.log(`  만들 수 있는 글자 ${total}개 중 문제 ${bad.length}개`); bad.slice(0, 30).forEach((b) => E(b)); if (bad.length > 30) E(`… 외 ${bad.length - 30}개`);

  console.log('② content.json 점검');
  let raw, from;
  if (src && /^https?:/.test(src)) { from = src; raw = await (await fetch(src, { cache: 'no-store' })).text(); }
  else if (src) { from = src; raw = fs.readFileSync(src, 'utf8'); }
  else if (fs.existsSync(sibling)) { from = sibling; raw = fs.readFileSync(sibling, 'utf8'); }
  else { from = DEFAULT_URL; raw = await (await fetch(DEFAULT_URL, { cache: 'no-store' })).text(); }
  console.log('  파일: ' + from);
  const c = JSON.parse(raw);
  if (c.schema !== 1) E('schema 가 1이 아님');
  const cons = c.consonants || [], vows = c.vowels || [], words = c.words || [], friends = c.friends || [];
  const seen = new Set();
  const letter = (x, kind, set) => {
    const id = `${kind} ${x.c}`; if (seen.has(id)) E(id + ' 중복'); seen.add(id);
    if (!set.includes(x.c)) E(`${id}: 한글 자모가 아님`);
    if (!x.name && !x.say) E(id + ': 이름/소리 없음'); if (!x.word || !x.emoji) E(id + ': 예시 단어/그림 없음');
    let is = A.jamoIssues(x.strokes);
    if (is.length && fix && Array.isArray(x.strokes) && x.strokes.length) { x.strokes = A.normalizeStrokes(x.strokes); is = A.jamoIssues(x.strokes); if (!is.length) console.log(`  ✓ ${id}: 획을 칸 가운데로 맞춤`); }
    is.forEach((m) => E(`${id}: ${m}`));
  };
  cons.forEach((x) => letter(x, '자음', A.CHO)); vows.forEach((x) => letter(x, '모음', A.JUNG));
  // 새 글자가 단어 쓰기에 쓰이는지 확인할 수 있도록, 내용을 앱 형식으로 적용해 점검
  const wk = words.map((w) => w.w); const dup = wk.filter((w, i) => wk.indexOf(w) !== i); dup.forEach((w) => E(`단어 중복: ${w}`));
  let noWrite = 0;
  for (const w of words) {
    if (!w.w || !w.emoji) { E(`단어 정보 부족: ${JSON.stringify(w)}`); continue; }
    const tier = [...w.w].some((ch) => (ch.charCodeAt(0) - 0xAC00) % 28) ? 2 : 1;
    if (w.tier !== tier) { if (fix) { w.tier = tier; console.log(`  ✓ ${w.w}: tier ${tier} 로 고침`); } else E(`${w.w}: tier 가 ${w.tier} 인데 ${tier}(받침 ${tier === 2 ? '있음' : '없음'})이어야 함`); }
    const problems = [];
    for (const ch of w.w) { if (!/[가-힣]/.test(ch)) { problems.push(`'${ch}' 한글 아님`); continue; } if (!A.syllPieces(ch)) problems.push(`${ch}: 아직 쓰기를 지원하지 않는 글자(ㅚㅟㅢ·겹받침 등)`); else { const is = A.syllIssues(ch); if (is.length) problems.push(`${ch}: ${is.join(', ')}`); } }
    if (problems.length) { noWrite++; W(`${w.w}: 쓰기 목록에서 빠짐 — ${problems.join(' / ')}`); }
  }
  console.log(`  단어 ${words.length}개 중 쓰기 가능 ${words.length - noWrite}개`);
  if (!friends.length || friends[0].need !== 0) E('친구 목록의 첫 번째는 need 0 이어야 함');
  friends.forEach((f) => { if (!/^[a-z]{2,12}$/.test(f.id || '')) E(`친구 id 이상함: ${f.id}`); });
  if (fix) { c.version = (c.version || 0) + 1; fs.writeFileSync(from, JSON.stringify(c)); console.log('  저장함(version ' + c.version + ')'); }
  console.log(`\n결과: 오류 ${errors}개, 알림 ${warns}개` + (errors ? '  → 고친 뒤 올려 주세요' : '  → 올려도 좋아요'));
  process.exit(errors ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
