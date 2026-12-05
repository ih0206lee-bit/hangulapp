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
// 한글 틀(0~100) 안의 칸 배치표: [왼쪽, 위, 오른쪽, 아래]. 인쇄용 한글 글자의 기본 짜임을 손으로 정함.
// 받침이 없으면(…1) 자음·모음이 틀을 채우고, 있으면(…2) 위쪽 60%에 자음+모음, 아래쪽에 받침이 놓임.
const BOX = {
  'V1.C': [14, 2, 52, 84],
  'V1.V': [70, 8, 82, 90],
  'V2.C': [14, 14, 58, 52],
  'V2.V': [72, 10, 82, 56],
  'V2.F': [24, 63, 80, 89],
  'H1.C': [18, 14, 80, 50],
  'H1.V': [12, 54, 88, 86],
  'H2.C': [20, 12, 80, 38],
  'H2.V': [10, 45, 88, 57],
  'H2.F': [20, 63, 80, 90],
  'K1.C': [10, 8, 46, 78],
  'K1.V1': [56, 12, 66, 84],
  'K1.V2': [66, 10, 88, 92],
  'K2.C': [12, 16, 48, 52],
  'K2.V1': [56, 12, 66, 58],
  'K2.V2': [68, 10, 88, 56],
  'K2.F': [24, 63, 82, 89],
  'M1.C': [16, 18, 58, 44],
  'M1.VO': [8, 52, 66, 74],
  'M1.VA': [70, 10, 80, 90],
  'M2.C': [18, 15, 62, 40],
  'M2.VO': [12, 44, 68, 57],
  'M2.VA': [70, 10, 80, 64],
  'M2.F': [24, 63, 80, 91],
};
const lbox = (key) => { const b = BOX[key]; return [b[0], b[1], b[2] - b[0], b[3] - b[1]]; };
const inBox = (c, b, fin) => {
  if (TWIN[c]) { const g = jamo(TWIN[c]); if (!g) return null; const [x, y, w, h] = b; return [...fit(g, [x, y, w * 0.46, h], 3), ...fit(g, [x + w * 0.54, y, w * 0.46, h], 3)]; }
  const s = jamo(c); if (!s) return null;
  if (CONS.some((x) => x.c === c)) { // 자음은 본래 가로세로 비율에서 너무 벗어나지 않게(길쭉한 ㅇ 방지)
    const p = s.flat(), w0 = Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0])), h0 = Math.max(...p.map((q) => q[1])) - Math.min(...p.map((q) => q[1])), a0 = w0 / Math.max(h0, 1);
    let [x, y, w, h] = b; const r = w / h, lo = a0 * 0.8, hi = a0 * (fin || r > 1.6 ? 3.2 : 1.25);
    if (r < lo) { const nh = w / lo; y += (h - nh) / 2; h = nh; } else if (r > hi) { const nw = h * hi; x += (w - nw) / 2; w = nw; }
    return fit(s, [x, y, w, h], 3);
  }
  return fit(s, b, 4);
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
      const s = inBox(A.j, nb, A.role === 'F'); if (!s) continue; A.box = nb; A.strokes = s; moved = true;
    }
    if (!moved) break;
  }
  return pieces;
}
// ㅐㅔㅒㅖ는 두 막대를 가로획으로 이어서 한 모음으로 그림(ㅐ는 가로획이 두 막대를 이음)
function fixComp(pieces, v) {
  if (!COMPOUND[v]) return pieces;
  const p1 = pieces.find((p) => p.role === 'V1'), p2 = pieces.find((p) => p.role === 'V2'); if (!p1 || !p2) return pieces;
  const [x1, y1, w1, h1] = p1.box, [x2, y2, w2, h2] = p2.box, c1 = x1 + w1 / 2, c2 = x2 + w2 / 2, ya = Math.min(y1, y2), yb = Math.max(y1 + h1, y2 + h2), hh = yb - ya;
  const right = 'ㅐㅒ'.includes(v), ys = ('ㅒㅖ'.includes(v) ? [0.34, 0.66] : [0.5]).map((t) => +(ya + hh * t).toFixed(1)), L = Math.min(12, (c2 - c1) * 0.7);
  const bar1 = [[+c1.toFixed(1), +ya.toFixed(1)], [+c1.toFixed(1), +yb.toFixed(1)]], bar2 = [[+c2.toFixed(1), +ya.toFixed(1)], [+c2.toFixed(1), +yb.toFixed(1)]];
  const ticks = ys.map((y) => (right ? [[+c1.toFixed(1), y], [+c2.toFixed(1), y]] : [[+(c1 - L).toFixed(1), y], [+c1.toFixed(1), y]]));
  p1.strokes = right ? [bar1, ...ticks] : [...ticks, bar1]; p2.strokes = [bar2];
  return pieces;
}
// 글자 하나를 조각(자음·모음·받침)별 획으로 돌려줌. 만들 수 없으면 null
function syllPieces(ch) {
  const n = ch.charCodeAt(0) - 0xAC00; if (!(n >= 0 && n <= 11171)) return null;
  const ci = Math.floor(n / 588), vi = Math.floor((n % 588) / 28), fi = n % 28, c = CHO[ci], v = JUNG[vi], f = fi ? JONG[fi] : '';
  if (f && !jamo(f)) return null;
  const pieces = []; let curBox = null; const ov = typeof SYLBOX !== 'undefined' && SYLBOX[ch]; const place = (j, role, key) => { const b = (ov && ov[pieces.length]) ? ov[pieces.length].slice() : lbox(key); const s = inBox(j, b, role === 'F'); if (!s) return false; pieces.push({ role, j, strokes: s, box: b }); return true; };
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
  return fixComp(repair(pieces), v);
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
const LIMITS = { margin: 1.5, minW: 54, minH: 50, minPieceW: 11, minPieceH: 9, minGap: 3.5, maxOverlap: 0.3 };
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
    if (!vowel && (w + h < 38 || Math.min(w, h) < 11)) bad.push(`${p.j} 너무 작음(${Math.round(w)}×${Math.round(h)})`);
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
