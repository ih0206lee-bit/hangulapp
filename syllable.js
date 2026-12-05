'use strict';
/* 글자(음절)를 획으로 만들고 검토하는 모듈. 앱과 Node 점검 도구(tools/check.js)가 같이 씁니다.
   data.js(CONS, VOWS, CHO, JUNG)가 먼저 불러와져 있어야 합니다. */
const JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const TWIN = { 'ㄲ': 'ㄱ', 'ㄸ': 'ㄷ', 'ㅃ': 'ㅂ', 'ㅆ': 'ㅅ', 'ㅉ': 'ㅈ' };
const VERT = 'ㅏㅑㅓㅕㅣ', HORZ = 'ㅗㅛㅜㅠㅡ';
const fit = (strokes, [x, y, w, h], pad = 3) => {
  const pts = strokes.flat(), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const mx = (v) => (x1 - x0 < 1 ? x + w / 2 : x + pad + ((v - x0) / (x1 - x0)) * (w - 2 * pad));
  const my = (v) => (y1 - y0 < 1 ? y + h / 2 : y + pad + ((v - y0) / (y1 - y0)) * (h - 2 * pad));
  return strokes.map((st) => st.map((p) => [+mx(p[0]).toFixed(1), +my(p[1]).toFixed(1)]));
};
const jamo = (c) => { const l = CONS.find((x) => x.c === c) || VOWS.find((x) => x.c === c); return l ? l.strokes : null; };
// 실제 글꼴(Jua)의 글자에서 자음·모음·받침이 차지하는 칸을 재서 만든 배치표: [왼쪽, 위, 오른쪽, 아래] (0~100 틀)
const LAYOUT = {"V1.C":{"ㄱ":[10.3,11.3,49.4,81.1],"ㄴ":[16.1,10.0,60.2,79.2],"ㄷ":[15.1,11.6,59.8,79.8],"ㄹ":[13.8,10.3,56.7,80.1],"ㅁ":[13.7,10.0,56.0,80.6],"ㅂ":[15.1,10.3,56.0,80.8],"ㅅ":[12.9,10.3,56.7,79.8],"ㅈ":[11.3,11.9,60.8,81.7],"ㅊ":[11.6,4.6,60.8,79.2],"ㅋ":[11.3,10.0,53.2,80.8],"ㅌ":[13.5,11.3,57.3,79.8],"ㅍ":[11.3,11.6,62.7,79.2],"ㅎ":[12.2,5.0,56.7,82.0],"ㅇ":[14.2,8.1,52.5,80.8],"*":[13.2,10.3,56.7,80.3]},"V1.V":{"ㅏ":[63.6,8.4,88.1,84.9],"ㅑ":[64.3,8.4,86.8,84.9],"ㅓ":[55.4,7.8,81.1,84.9],"ㅕ":[55.7,8.1,80.8,84.6],"ㅣ":[68.2,8.1,80.9,85.2],"*":[63.6,8.1,81.1,84.9]},"V2.C":{"ㄱ":[11.3,9.7,53.5,49.7],"ㄴ":[15.4,8.8,55.7,49.4],"ㄷ":[13.8,9.7,56.0,49.7],"ㄹ":[13.8,9.1,55.7,50.3],"ㅁ":[12.9,9.1,55.7,49.4],"ㅂ":[14.8,8.8,54.4,50.3],"ㅅ":[12.2,9.4,57.6,49.7],"ㅈ":[11.9,9.7,59.5,50.0],"ㅊ":[12.6,5.9,53.2,51.0],"ㅋ":[12.2,8.4,54.4,51.6],"ㅌ":[13.5,8.4,55.1,51.0],"ㅍ":[12.1,10.7,59.2,49.4],"ㅎ":[11.3,4.3,59.2,53.2],"ㅇ":[11.9,7.5,55.7,50.3],"*":[12.4,8.9,55.7,50.1]},"V2.V":{"ㅏ":[65.5,8.1,88.4,51.3],"ㅑ":[70.0,9.4,91.6,57.6],"ㅓ":[58.2,7.8,81.4,51.9],"ㅕ":[57.9,7.8,81.4,53.6],"ㅣ":[69.4,8.4,80.9,51.6],"*":[65.5,8.1,81.4,51.9]},"V2.F":{"ㄴ":[20.5,56.3,82.0,84.3],"ㄹ":[17.0,54.8,81.1,85.5],"ㅁ":[17.3,57.0,80.5,84.3],"ㅇ":[18.6,55.4,81.4,84.9],"ㅂ":[18.9,54.4,80.1,85.2],"*":[18.6,55.4,81.1,84.9]},"H1.C":{"ㄱ":[16.1,11.3,76.0,58.2],"ㄴ":[18.8,10.3,76.8,48.9],"ㄷ":[17.6,10.5,78.1,51.0],"ㄹ":[18.6,9.7,77.6,50.0],"ㅁ":[18.3,10.0,76.6,48.1],"ㅂ":[19.5,9.4,76.6,48.1],"ㅅ":[18.6,9.4,77.0,55.7],"ㅈ":[17.6,11.0,78.6,56.7],"ㅊ":[18.6,2.4,77.3,54.4],"ㅋ":[17.3,10.7,77.3,60.8],"ㅌ":[18.6,9.7,77.0,52.2],"ㅍ":[15.6,10.8,80.1,50.8],"ㅎ":[16.4,4.3,79.5,51.6],"ㅇ":[18.3,8.1,79.2,50.0],"*":[18.3,9.8,77.3,51.3]},"H1.V":{"ㅗ":[11.6,49.7,84.9,78.9],"ㅛ":[11.9,53.3,84.6,78.9],"ㅡ":[13.2,67.1,83.3,78.6],"ㅜ":[13.2,56.0,83.3,85.5],"ㅠ":[13.2,56.7,83.3,85.7],"*":[13.2,56.0,83.3,78.9]},"H2.C":{"ㄱ":[16.1,10.0,79.2,37.9],"ㄴ":[18.9,7.8,75.4,35.7],"ㄷ":[16.5,9.7,79.2,38.6],"ㄹ":[16.4,6.9,79.5,40.5],"ㅁ":[17.8,11.0,79.2,39.2],"ㅂ":[17.0,8.1,80.1,41.8],"ㅅ":[18.3,4.6,77.0,38.9],"ㅈ":[17.3,6.9,78.2,39.2],"ㅊ":[17.3,4.0,78.2,39.2],"ㅋ":[16.7,7.5,75.4,41.8],"ㅌ":[18.3,6.5,76.3,41.4],"ㅍ":[15.7,10.0,80.0,37.6],"ㅎ":[13.5,4.0,82.4,38.9],"ㅇ":[16.4,6.5,80.8,37.9],"*":[16.9,7.2,79.2,39.0]},"H2.V":{"ㅗ":[13.5,33.5,83.0,54.1],"ㅛ":[7.8,37.6,88.7,57.3],"ㅜ":[11.3,43.3,85.2,66.5],"ㅠ":[11.3,45.9,85.2,68.4],"ㅡ":[12.6,43.0,83.9,54.1],"*":[11.3,43.0,85.2,57.3]},"H2.F":{"ㄴ":[16.1,61.4,80.8,83.3],"ㄹ":[16.1,54.8,80.5,85.4],"ㅁ":[17.0,58.9,80.1,85.1],"ㅇ":[16.4,59.5,78.6,85.2],"ㅂ":[17.3,57.3,78.6,86.8],"*":[16.4,58.9,80.1,85.2]},"K1.C":{"ㄴ":[14.3,10.2,48.7,78.2],"ㄷ":[13.4,11.0,49.8,79.2],"ㅅ":[11.1,9.2,51.1,79.8],"ㅈ":[10.7,11.9,50.6,79.2],"ㅊ":[12.2,5.3,51.6,79.2],"ㅌ":[13.4,11.3,50.3,79.8],"ㅍ":[10.0,11.6,54.1,78.9],"*":[12.1,11.2,50.5,79.2]},"K1.V1":{"ㅔ":[42.7,8.4,66.2,83.3],"ㅖ":[43.7,8.4,66.8,83.0],"ㅒ":[4.0,30.0,50.6,76.6],"*":[42.7,8.4,66.2,83.0]},"K1.V2":{"ㅔ":[71.3,8.1,82.7,84.3],"ㅖ":[71.9,8.3,83.2,83.3],"ㅒ":[56.7,10.3,82.4,95.0],"*":[71.3,8.3,82.7,84.3]},"K2.C":{"ㄱ":[10.7,10.0,45.6,50.0],"ㄴ":[14.3,11.3,49.2,51.9],"ㄷ":[13.2,10.0,50.3,51.1],"ㄹ":[13.8,9.7,51.0,49.7],"ㅁ":[10.3,16.7,45.6,53.8],"ㅂ":[10.3,15.1,46.5,56.0],"ㅅ":[11.0,10.3,50.3,50.3],"ㅈ":[11.0,11.3,50.6,52.9],"ㅌ":[13.2,8.4,49.5,51.7],"ㅎ":[11.6,13.5,47.8,60.5],"*":[11.3,11.3,49.4,51.4]},"K2.V1":{"ㅔ":[46.5,8.4,66.5,52.9],"ㅖ":[46.2,12.2,65.5,60.2],"ㅒ":[5.3,24.6,51.9,58.9],"*":[46.2,12.2,65.5,58.9]},"K2.V2":{"ㅔ":[71.3,8.1,82.0,52.9],"ㅖ":[75.1,10.3,82.4,60.2],"ㅒ":[57.0,10.3,82.4,61.4],"*":[71.3,10.3,82.4,60.2]},"K2.F":{"ㄴ":[21.4,56.7,83.9,84.3],"ㄹ":[17.6,54.8,82.0,85.2],"ㅁ":[21.1,65.9,81.7,96.0],"ㅇ":[19.5,56.0,82.4,85.2],"ㅂ":[21.1,62.4,82.4,96.0],"*":[21.1,56.7,82.4,85.2]},"M1.C":{"ㄱ":[14.5,12.4,58.6,53.5],"ㄴ":[16.8,9.1,58.6,45.1],"ㅅ":[11.1,7.8,60.6,49.4],"ㅈ":[12.2,8.1,59.5,48.1],"ㅊ":[14.0,4.2,60.3,50.3],"ㅋ":[12.7,10.7,58.2,53.6],"ㅇ":[13.4,7.8,58.2,47.1],"*":[13.4,8.1,58.6,49.4]},"M1.VO":{"ㅘ":[9.1,49.4,60.5,77.6],"ㅝ":[11.9,50.3,65.5,83.6],"*":[10.5,49.8,63.0,80.6]},"M1.VA":{"ㅘ":[64.9,8.1,89.0,84.6],"ㅝ":[52.2,8.1,83.0,84.9],"*":[58.6,8.1,86.0,84.8]},"M2.C":{"ㄱ":[13.8,8.4,58.9,37.3],"ㄴ":[16.1,13.0,63.3,37.9],"ㄷ":[15.7,16.1,62.7,39.2],"ㄹ":[15.7,15.1,64.4,44.9],"ㅁ":[16.7,8.4,58.9,35.7],"ㅂ":[15.4,13.5,63.0,43.3],"ㅅ":[10.0,12.2,67.4,39.5],"ㅈ":[10.3,16.1,67.1,41.1],"ㅊ":[9.1,10.7,67.4,44.9],"ㅋ":[14.5,8.1,57.6,41.3],"ㅌ":[15.7,15.4,62.8,44.0],"ㅎ":[12.4,3.4,60.3,36.8],"ㅇ":[13.5,6.2,58.2,36.0],"*":[14.2,12.6,62.8,39.4]},"M2.VO":{"ㅘ":[10.3,32.6,60.2,56.3],"ㅝ":[8.8,44.9,67.4,64.6],"*":[9.6,38.8,63.8,60.4]},"M2.VA":{"ㅘ":[66.5,9.4,89.0,59.5],"ㅝ":[56.7,10.3,81.4,65.2],"*":[61.6,9.9,85.2,62.4]},"M2.F":{"ㄴ":[20.5,69.0,84.6,93.1],"ㄹ":[18.3,61.3,81.9,90.1],"ㅁ":[20.2,68.1,80.8,96.0],"ㅇ":[18.9,67.8,82.7,95.0],"ㅂ":[18.9,62.7,80.1,96.0],"*":[18.9,67.8,81.9,95.0]}};
// 글자 칸을 글자 종류별로 0~100 틀 가득 차게 키움(비율은 그대로): 작은 칸에서 획이 뭉개지지 않게
(function growLayout() {
  const groups = {}; for (const k in LAYOUT) (groups[k.split('.')[0]] = groups[k.split('.')[0]] || []).push(k);
  for (const g in groups) {
    const bs = groups[g].map((k) => LAYOUT[k]['*']);
    const x0 = Math.min(...bs.map((b) => b[0])), x1 = Math.max(...bs.map((b) => b[2])), y0 = Math.min(...bs.map((b) => b[1])), y1 = Math.max(...bs.map((b) => b[3]));
    const s = Math.min(94 / (x1 - x0), 94 / (y1 - y0)), xc = (x0 + x1) / 2, cl = (v) => Math.max(2, Math.min(98, v));
    for (const k of groups[g]) for (const j in LAYOUT[k]) { const b = LAYOUT[k][j]; LAYOUT[k][j] = [cl(50 + (b[0] - xc) * s), cl(3 + (b[1] - y0) * s), cl(50 + (b[2] - xc) * s), cl(3 + (b[3] - y0) * s)]; }
  }
})();
for (const k in LAYOUT) for (const j of ['ㅒ', 'ㅖ']) delete LAYOUT[k][j]; // 이 모음들은 측정값이 불안정해서 ㅐ·ㅔ 칸을 대신 씀
const ALIAS = { 'ㅒ': 'ㅐ', 'ㅖ': 'ㅔ' }; // 측정이 적은 겹모음은 비슷한 모음의 칸을 씀
const lbox = (key, j) => { const t = LAYOUT[key]; const b = t[j] || t[ALIAS[j]] || t['*']; return [b[0], b[1], b[2] - b[0], b[3] - b[1]]; };
const inBox = (c, b) => {
  if (TWIN[c]) { const g = jamo(TWIN[c]); if (!g) return null; const [x, y, w, h] = b; return [...fit(g, [x, y, w * 0.46, h], 3), ...fit(g, [x + w * 0.54, y, w * 0.46, h], 3)]; }
  const s = jamo(c); return s ? fit(s, b, 4) : null;
};
const COMPOUND = { 'ㅐ': ['ㅏ', 'ㅣ'], 'ㅒ': ['ㅑ', 'ㅣ'], 'ㅔ': ['ㅓ', 'ㅣ'], 'ㅖ': ['ㅕ', 'ㅣ'] }, MIXED = { 'ㅘ': ['ㅗ', 'ㅏ'], 'ㅝ': ['ㅜ', 'ㅓ'] };
// 서로 너무 붙거나 겹친 조각은 앞쪽(자음/모음) 조각을 줄여서 간격을 확보
const ORDER = { C: 0, V: 1, V1: 1, VO: 1, VA: 2, V2: 2, F: 3 };
function repair(pieces) {
  const GAP = 4.6;
  for (let it = 0; it < 6; it++) {
    let moved = false;
    for (let i = 0; i < pieces.length; i++) for (let j = 0; j < pieces.length; j++) {
      const A = pieces[i], B = pieces[j]; if (i === j || ORDER[A.role] >= ORDER[B.role]) continue;
      if (A.role === 'V1' && B.role === 'V2') continue; // ㅐ의 ㅏ+ㅣ는 붙어 있어도 됨
      const d = pieceDist(A, B); if (d >= GAP) continue;
      const a = bboxOf(A.strokes), b = bboxOf(B.strokes), dx = b[0] - a[2], dy = b[1] - a[3], need = GAP - d + 0.4;
      const nb = A.box.slice();
      if (dy > dx) nb[3] -= need; else nb[2] -= need; // 위아래로 쌓였으면 아래를, 옆에 있으면 오른쪽을 줄임
      if (nb[2] < 8 || nb[3] < 8) continue;
      const s = inBox(A.j, nb); if (!s) continue; A.box = nb; A.strokes = s; moved = true;
    }
    if (!moved) break;
  }
  return pieces;
}
// 글자 하나를 조각(자음·모음·받침)별 획으로 돌려줌. 만들 수 없으면 null
function syllPieces(ch) {
  const n = ch.charCodeAt(0) - 0xAC00; if (!(n >= 0 && n <= 11171)) return null;
  const ci = Math.floor(n / 588), vi = Math.floor((n % 588) / 28), fi = n % 28, c = CHO[ci], v = JUNG[vi], f = fi ? JONG[fi] : '';
  if (f && !jamo(f)) return null;
  const pieces = []; let curBox = null; const place = (j, role, key, id) => { const b = lbox(key, id); if (role === 'F' && 'ㅊㅎㅋㅌㅍㄲㅆ'.includes(j) && b[3] < 36) { b[1] -= 36 - b[3]; b[3] = 36; } /* 획이 많은 받침은 칸을 높게(앞 조각이 알아서 줄어듦) */ const s = inBox(j, b); if (!s) return false; pieces.push({ role, j, strokes: s, box: b }); return true; };
  const F = f ? 2 : 1, tc = TWIN[c] || c;
  if (MIXED[v]) {
    const [a, b] = MIXED[v], k = 'M' + F;
    if (!place(c, 'C', k + '.C', tc) || !place(a, 'VO', k + '.VO', v) || !place(b, 'VA', k + '.VA', v)) return null;
    if (f && !place(f, 'F', k + '.F', f)) return null;
    return repair(pieces);
  }
  const vertical = VERT.includes(v), horizontal = HORZ.includes(v), comp = COMPOUND[v];
  if (!vertical && !horizontal && !comp) return null;
  const k = (comp ? 'K' : vertical ? 'V' : 'H') + F;
  if (!place(c, 'C', k + '.C', tc)) return null;
  if (comp) { const [a, b] = comp; if (!place(a, 'V1', k + '.V1', v) || !place(b, 'V2', k + '.V2', v)) return null; }
  else if (!place(v, 'V', k + '.V', v)) return null;
  if (f && !place(f, 'F', k + '.F', f)) return null;
  return repair(pieces);
}
const syllStrokes = (ch) => { const p = syllPieces(ch); return p ? p.flatMap((x) => x.strokes) : null; };

/* ---- 검토기: 글자 모양이 아이들이 따라 쓰기에 알맞은지 숫자로 점검 ---- */
const bboxOf = (ss) => { const p = ss.flat(); const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
function segDist(a, b, c, d) { // 두 선분 사이 최소 거리
  const pd = (p, q, r) => { const dx = r[0] - q[0], dy = r[1] - q[1], l = dx * dx + dy * dy; let t = l ? ((p[0] - q[0]) * dx + (p[1] - q[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - (q[0] + t * dx), p[1] - (q[1] + t * dy)); };
  const cross = (p, q, r, s) => { const o = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0; };
  if (cross(a, b, c, d)) return 0;
  return Math.min(pd(a, c, d), pd(b, c, d), pd(c, a, b), pd(d, a, b));
}
const pieceDist = (A, B) => { let m = 1e9; for (const s of A.strokes) for (let i = 1; i < s.length; i++) for (const u of B.strokes) for (let j = 1; j < u.length; j++) m = Math.min(m, segDist(s[i - 1], s[i], u[j - 1], u[j])); return m; };
const THIN = 'ㅡㅣ'; // 원래 가늘고 긴 모음
const LIMITS = { margin: 1.5, minW: 54, minH: 58, minPieceW: 11, minPieceH: 9, minGap: 2, maxOverlap: 0.3 };
function syllIssues(ch) {
  const ps = syllPieces(ch); if (!ps) return ['만들 수 없는 글자'];
  const bad = [], L = LIMITS, all = ps.flatMap((p) => p.strokes), bb = bboxOf(all);
  if (bb[0] < L.margin || bb[1] < L.margin || bb[2] > 100 - L.margin || bb[3] > 100 - L.margin) bad.push('틀 밖으로 나감');
  if (bb[2] - bb[0] < L.minW) bad.push('너무 좁음'); if (bb[3] - bb[1] < L.minH) bad.push('너무 낮음');
  const bbs = ps.map((p) => bboxOf(p.strokes));
  ps.forEach((p, i) => {
    const b = bbs[i], w = b[2] - b[0], h = b[3] - b[1], vowel = p.role[0] === 'V';
    const thinW = vowel && (THIN.includes(p.j) || 'ㅗㅛㅜㅠ'.includes(p.j)) , thinH = vowel && 'ㅡㅗㅛㅜㅠㅓㅏ'.includes(p.j) && false;
    if (!(vowel && THIN.includes(p.j) || vowel && 'ㅣ'.includes(p.j)) && !vowel) { if (w < L.minPieceW) bad.push(`${p.j} 너무 좁음(${Math.round(w)})`); if (h < L.minPieceH) bad.push(`${p.j} 너무 납작함(${Math.round(h)})`); }
    if (vowel && w + h < 22) bad.push(`${p.j} 너무 작음`);
  });
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = bbs[i], b = bbs[j], ow = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), oh = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    if (ow > 0 && oh > 0) { const ratio = (ow * oh) / Math.min((a[2] - a[0]) * (a[3] - a[1]) || 1, (b[2] - b[0]) * (b[3] - b[1]) || 1); if (ratio > L.maxOverlap && pieceDist(ps[i], ps[j]) < 4.5) bad.push(`${ps[i].j}·${ps[j].j} 겹침(${Math.round(ratio * 100)}%)`); }
    const d = pieceDist(ps[i], ps[j]); if (d < L.minGap && !(ps[i].role === 'V1' && ps[j].role === 'V2')) bad.push(`${ps[i].j}·${ps[j].j} 너무 붙음(${d.toFixed(1)})`);
  }
  return bad;
}
const canWrite = (w) => [...w].every((ch) => syllPieces(ch) && !syllIssues(ch).length);

/* ---- 자음·모음 한 글자(큰 칸에 쓰는 연습)용 검토 ---- */
function jamoIssues(strokes) {
  const bad = [];
  if (!Array.isArray(strokes) || !strokes.length || strokes.length > 8) return ['획 수가 이상함(1~8획)'];
  for (const s of strokes) {
    if (!Array.isArray(s) || s.length < 2 || s.length > 80) return ['한 획의 점 수가 이상함(2~80개)'];
    for (const p of s) if (!(Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && n >= 0 && n <= 100))) return ['좌표가 0~100을 벗어남'];
    let len = 0; for (let i = 1; i < s.length; i++) len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    if (len < 6) bad.push('너무 짧은 획(6 미만)');
  }
  const b = bboxOf(strokes), w = b[2] - b[0], h = b[3] - b[1];
  if (Math.max(w, h) < 45) bad.push(`글자가 너무 작음(${Math.round(Math.max(w, h))}, 45 이상 필요)`);
  if (b[0] < 4 || b[1] < 4 || b[2] > 96 || b[3] > 96) bad.push('가장자리에 너무 붙음(4~96 안에 두세요)');
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  if (Math.abs(cx - 50) > 14 || Math.abs(cy - 50) > 14) bad.push('가운데에서 너무 치우침');
  return bad;
}
// 획 묶음을 칸 가운데에 맞춰 키워 줌(가로세로 비율은 유지)
function normalizeStrokes(strokes, size = 72) {
  const b = bboxOf(strokes), w = Math.max(b[2] - b[0], 1), h = Math.max(b[3] - b[1], 1), k = Math.min(size / w, size / h, 3), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  return strokes.map((s) => s.map((p) => [+(50 + (p[0] - cx) * k).toFixed(1), +(50 + (p[1] - cy) * k).toFixed(1)]));
}
