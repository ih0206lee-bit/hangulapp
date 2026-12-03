'use strict';
/* 한글 친구 — 유아용 한글 익히기. 서버 없이 이 기기에만 저장합니다. */
const KEY = 'hangulapp.v1';
const APP_VERSION = 'v1'; // sw.js의 VERSION과 같게 유지
const CFG = window.APP_CONFIG || {};
const NATIVE = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
const plugin = (n) => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[n]) || null;
const $app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- 저장 ---------- */
const defaults = () => ({ stars: 0, traced: {}, wordsOk: 0, rate: 0.85, sound: true, seenFriends: 1 });
let S = (() => { try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return defaults(); } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } };

/* ---------- 소리(TTS) ---------- */
let koVoice = null;
const pickVoice = () => { const vs = window.speechSynthesis ? speechSynthesis.getVoices() : []; koVoice = vs.find((v) => /^ko/i.test(v.lang)) || null; };
if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
async function speak(text) {
  if (!S.sound || !text) return;
  const tts = NATIVE ? plugin('TextToSpeech') : null;
  if (tts) { try { await tts.stop(); await tts.speak({ text, lang: 'ko-KR', rate: S.rate, pitch: 1.1, volume: 1 }); } catch (e) { /* ignore */ } return; }
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = S.rate; u.pitch = 1.15; if (koVoice) u.voice = koVoice;
  speechSynthesis.speak(u);
}
// 효과음(짧은 소리): 오디오 파일 없이 만든 간단한 소리
let AC = null;
function beep(freqs, dur = 0.12) {
  if (!S.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    let t = AC.currentTime;
    for (const f of freqs) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + 0.02); t += dur * 0.85; }
  } catch (e) { /* ignore */ }
}
const sfx = { ok: () => beep([660, 880, 1100]), tap: () => beep([520], 0.07), no: () => beep([300, 240], 0.14), star: () => beep([784, 988, 1175, 1568], 0.1) };

/* ---------- 캐릭터(직접 그린 SVG) ---------- */
const FACE = { bunny: '#ffffff', bear: '#c98f5e', chick: '#ffe27a', cat: '#f6b96b', dog: '#ead2ac', panda: '#ffffff', fox: '#f08c4a', frog: '#86d17a' };
function mascot(kind, size = 120, mood = 'happy') {
  const c = FACE[kind] || '#fff', ink = '#5b4636';
  let back = '', front = '';
  if (kind === 'bunny') back = `<ellipse cx="44" cy="31" rx="11" ry="26" fill="${c}" stroke="${ink}" stroke-width="3"/><ellipse cx="44" cy="33" rx="5" ry="17" fill="#ffc4d6"/><ellipse cx="76" cy="31" rx="11" ry="26" fill="${c}" stroke="${ink}" stroke-width="3"/><ellipse cx="76" cy="33" rx="5" ry="17" fill="#ffc4d6"/>`;
  if (kind === 'bear') back = `<circle cx="32" cy="38" r="14" fill="${c}" stroke="${ink}" stroke-width="3"/><circle cx="88" cy="38" r="14" fill="${c}" stroke="${ink}" stroke-width="3"/><circle cx="32" cy="38" r="7" fill="#f2cba6"/><circle cx="88" cy="38" r="7" fill="#f2cba6"/>`;
  if (kind === 'panda') back = `<circle cx="32" cy="38" r="14" fill="#4a4a55" stroke="${ink}" stroke-width="3"/><circle cx="88" cy="38" r="14" fill="#4a4a55" stroke="${ink}" stroke-width="3"/>`;
  if (kind === 'cat') back = `<path d="M30 54 L34 22 L58 38 Z" fill="${c}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M90 54 L86 22 L62 38 Z" fill="${c}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M36 44 L38 31 L48 38 Z" fill="#ffc4d6"/><path d="M84 44 L82 31 L72 38 Z" fill="#ffc4d6"/>`;
  if (kind === 'fox') back = `<path d="M28 56 L30 20 L58 38 Z" fill="${c}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M92 56 L90 20 L62 38 Z" fill="${c}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/><path d="M34 46 L35 29 L47 37 Z" fill="#4a3a35"/><path d="M86 46 L85 29 L73 37 Z" fill="#4a3a35"/>`;
  if (kind === 'dog') back = `<ellipse cx="26" cy="62" rx="12" ry="24" fill="#8b5a3c" stroke="${ink}" stroke-width="3" transform="rotate(14 26 62)"/><ellipse cx="94" cy="62" rx="12" ry="24" fill="#8b5a3c" stroke="${ink}" stroke-width="3" transform="rotate(-14 94 62)"/>`;
  if (kind === 'frog') back = `<circle cx="38" cy="34" r="14" fill="${c}" stroke="${ink}" stroke-width="3"/><circle cx="82" cy="34" r="14" fill="${c}" stroke="${ink}" stroke-width="3"/><circle cx="38" cy="34" r="8" fill="#fff"/><circle cx="82" cy="34" r="8" fill="#fff"/>`;
  const head = `<circle cx="60" cy="68" r="38" fill="${c}" stroke="${ink}" stroke-width="3.5"/>`;
  if (kind === 'panda') front += `<ellipse cx="46" cy="64" rx="9" ry="11" fill="#4a4a55" transform="rotate(20 46 64)"/><ellipse cx="74" cy="64" rx="9" ry="11" fill="#4a4a55" transform="rotate(-20 74 64)"/>`;
  if (kind === 'bear' || kind === 'dog' || kind === 'fox') front += `<ellipse cx="60" cy="82" rx="17" ry="12" fill="${kind === 'fox' ? '#fff3e6' : '#f6dcc0'}"/>`;
  if (kind === 'chick') front += `<path d="M52 32 Q56 18 60 30 Q64 16 70 30" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;
  const eyeY = kind === 'frog' ? 36 : 64;
  const ex = kind === 'frog' ? [38, 82] : [45, 75];
  const eyes = (mood === 'cheer')
    ? ex.map((x) => `<path d="M${x - 6} ${eyeY + 2} Q${x} ${eyeY - 7} ${x + 6} ${eyeY + 2}" fill="none" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`).join('')
    : ex.map((x) => `<ellipse cx="${x}" cy="${eyeY}" rx="5.2" ry="6.4" fill="${ink}"/><circle cx="${x + 1.8}" cy="${eyeY - 2.4}" r="1.8" fill="#fff"/>`).join('');
  const nose = kind === 'chick' ? `<path d="M54 76 L66 76 L60 85 Z" fill="#ff9a3c" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`
    : kind === 'frog' ? '' : kind === 'cat' ? `<path d="M56 76 L64 76 L60 81 Z" fill="#ff8aa0"/>` : `<ellipse cx="60" cy="76" rx="5.5" ry="4" fill="${ink}"/>`;
  const mouth = kind === 'chick' ? '' : mood === 'cheer' ? `<path d="M50 84 Q60 98 70 84 Z" fill="#c4495a" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>` : `<path d="M52 85 Q60 92 68 85" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;
  const cheeks = `<circle cx="36" cy="80" r="6.5" fill="#ff9db4" opacity=".55"/><circle cx="84" cy="80" r="6.5" fill="#ff9db4" opacity=".55"/>`;
  const whisk = kind === 'cat' ? `<path d="M24 72 L40 76 M24 82 L40 80 M96 72 L80 76 M96 82 L80 80" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>` : '';
  return `<svg class="mascot" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="캐릭터">${back}${head}${front}${cheeks}${eyes}${nose}${mouth}${whisk}</svg>`;
}
const friendOf = (i) => FRIENDS[i % FRIENDS.length];
const unlockedFriends = () => FRIENDS.filter((f) => S.stars >= f.need);
const curFriend = () => { const u = unlockedFriends(); return u[(S.stars + u.length) % u.length] || FRIENDS[0]; };

/* ---------- 화면 공통 ---------- */
let view = 'home', param = null;
function go(v, p = null, push = true) { view = v; param = p; if (push && v !== 'home') history.pushState({ v, p }, ''); render(); window.scrollTo(0, 0); }
window.addEventListener('popstate', (e) => { const s = e.state; if (s && s.v) { view = s.v; param = s.p; } else { view = 'home'; param = null; } render(); });
const backBtn = (to = 'home') => `<button class="round-btn" data-act="back" data-to="${to}" aria-label="뒤로">◀</button>`;
const starBadge = () => `<div class="stars" aria-label="별 ${S.stars}개"><span>⭐</span><b>${S.stars}</b></div>`;
const topbar = (left, title) => `<header class="top">${left}<h1>${title}</h1>${starBadge()}</header>`;
function render() { ({ home, picker, letter, syll, words, game, friends, parent }[view] || home)(); }

/* ---------- 홈 ---------- */
function home() {
  const f = curFriend();
  $app.innerHTML = `<header class="top home-top"><div class="hello">${mascot(f.id, 76, 'cheer')}<div class="bubble">같이 한글 놀이해요!</div></div>${starBadge()}</header>
    <main class="menu-grid">
      <button class="big m1" data-act="picker" data-k="cons"><span class="gl">ㄱ ㄴ</span><b>자음</b></button>
      <button class="big m2" data-act="picker" data-k="vow"><span class="gl">ㅏ ㅓ</span><b>모음</b></button>
      <button class="big m3" data-act="go" data-v="syll"><span class="gl">가 나</span><b>글자 만들기</b></button>
      <button class="big m4" data-act="go" data-v="words"><span class="gl">🍎 🐰</span><b>단어 놀이</b></button>
      <button class="big m5 wide" data-act="go" data-v="friends"><span class="gl">${unlockedFriends().slice(0, 4).map((x) => mascot(x.id, 44)).join('')}</span><b>내 친구들 ${unlockedFriends().length}/${FRIENDS.length}</b></button>
    </main>
    <button class="parent-link" data-act="parent" aria-label="부모님 메뉴">⚙</button>`;
}

/* ---------- 글자 고르기 ---------- */
function picker() {
  const isC = param === 'cons', list = isC ? CONS : VOWS;
  $app.innerHTML = topbar(backBtn(), isC ? '자음' : '모음') + `<main class="tiles">${list.map((l, i) => `<button class="tile t${i % 7}" data-act="letter" data-k="${param}" data-i="${i}" aria-label="${esc(l.name)}"><span class="g">${l.c}</span>${S.traced[l.c] ? '<i class="done">⭐</i>' : ''}</button>`).join('')}</main>`;
}

/* ---------- 글자 하나 ---------- */
let tracer = null, letterTab = 'see';
function letter() {
  const { k, i } = param, l = (k === 'cons' ? CONS : VOWS)[i];
  const say = k === 'cons' ? l.name : l.say;
  $app.innerHTML = topbar(backBtn(k === 'cons' ? 'picker-cons' : 'picker-vow'), k === 'cons' ? '자음' : '모음') + `
    <main class="letter">
      <div class="tabs" role="tablist"><button class="tab ${letterTab === 'see' ? 'on' : ''}" data-act="tab" data-t="see">👀 보기</button><button class="tab ${letterTab === 'write' ? 'on' : ''}" data-act="tab" data-t="write">✏️ 써 보기</button></div>
      <div class="stage" id="stage">${letterTab === 'see' ? seeHtml(l) : '<canvas id="cv" aria-label="따라 쓰기 칸"></canvas>'}</div>
      <div class="name-row"><button class="speak" data-act="say" data-t="${esc(say)}">🔊 ${esc(k === 'cons' ? l.name : l.say)}</button>
        <button class="speak alt" data-act="say" data-t="${esc(l.ex[0])}"><span class="em">${l.ex[1]}</span> ${esc(l.ex[0])}</button></div>
      <div class="nav-row"><button class="nav" data-act="step" data-d="-1" ${i === 0 ? 'disabled' : ''}>◀ 이전</button><button class="nav" data-act="step" data-d="1" ${i === (k === 'cons' ? CONS : VOWS).length - 1 ? 'disabled' : ''}>다음 ▶</button></div>
    </main>`;
  if (letterTab === 'write') startTracer(l);
  else { stopTracer(); setTimeout(() => speak(say), 250); }
}
function seeHtml(l) {
  let d = 0;
  const paths = l.strokes.map((st, n) => {
    const len = st.reduce((s, p, j) => (j ? s + Math.hypot(p[0] - st[j - 1][0], p[1] - st[j - 1][1]) : 0), 0);
    const delay = d; d += 0.9 + len / 120;
    return `<polyline class="anim" points="${st.map((p) => p.join(',')).join(' ')}" style="--len:${len.toFixed(0)};--delay:${delay.toFixed(2)}s" pathLength="${len.toFixed(0)}"/><g class="num" style="--delay:${delay.toFixed(2)}s"><circle cx="${st[0][0]}" cy="${st[0][1]}" r="6"/><text x="${st[0][0]}" y="${st[0][1] + 2.6}">${n + 1}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 100 100" class="see" role="img" aria-label="${esc(l.c)} 획순"><rect x="2" y="2" width="96" height="96" rx="12" class="plate"/>${paths}</svg><button class="replay" data-act="replay" aria-label="다시 보기">↻</button>`;
}

/* ---------- 따라 쓰기 ---------- */
function stopTracer() { if (tracer) { tracer.destroy(); tracer = null; } }
function startTracer(l) {
  stopTracer();
  const cv = document.getElementById('cv'); if (!cv) return;
  tracer = makeTracer(cv, l.strokes, () => {
    S.traced[l.c] = (S.traced[l.c] || 0) + 1; addStars(1); save();
    celebrate();
    const next = document.querySelector('.nav[data-d="1"]');
    setTimeout(() => { if (next && !next.disabled) next.classList.add('pulse'); }, 600);
  });
}
function makeTracer(cv, strokes, onDone) {
  const ctx = cv.getContext('2d'); let W = 0, dpr = 1;
  const cps = strokes.map((st) => { const pts = []; for (let j = 1; j < st.length; j++) { const [x0, y0] = st[j - 1], [x1, y1] = st[j], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4)); for (let t = 0; t < n; t++) pts.push([x0 + (x1 - x0) * t / n, y0 + (y1 - y0) * t / n]); } pts.push(st[st.length - 1]); return pts; });
  let si = 0, p = -1, ink = [], drawing = false, shake = 0, raf = 0, t0 = performance.now();
  const R = 15; // 따라 그릴 때 허용 거리(0~100 상자 기준): 아이 손에 맞게 넉넉하게
  const size = () => { const r = cv.getBoundingClientRect(); dpr = window.devicePixelRatio || 1; W = Math.round(r.width); cv.width = W * dpr; cv.height = W * dpr; };
  const px = (x) => (x / 100) * W;
  const toBox = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]; };
  function path(st) { ctx.beginPath(); st.forEach((q, j) => (j ? ctx.lineTo(px(q[0]), px(q[1])) : ctx.moveTo(px(q[0]), px(q[1])))); }
  function frame(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, W);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let n = 0; n < strokes.length; n++) {
      if (n < si) { path(strokes[n]); ctx.strokeStyle = '#ff7a59'; ctx.lineWidth = px(13); ctx.stroke(); continue; }
      path(strokes[n]); ctx.strokeStyle = n === si ? '#dbe3ff' : '#eceffb'; ctx.lineWidth = px(15); ctx.stroke();
      path(strokes[n]); ctx.setLineDash([px(2.2), px(3.6)]); ctx.strokeStyle = n === si ? '#6f86e8' : '#b8c2e8'; ctx.lineWidth = px(1.6); ctx.stroke(); ctx.setLineDash([]);
    }
    // 현재 획: 시작점 안내(통통 튀는 점)와 번호
    if (si < strokes.length) {
      const st = strokes[si], b = Math.abs(Math.sin((now - t0) / 350)) * 2.2;
      ctx.beginPath(); ctx.arc(px(st[0][0]), px(st[0][1]), px(6 + b), 0, 7); ctx.fillStyle = '#4f6df0'; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `700 ${px(7)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(si + 1), px(st[0][0]), px(st[0][1]) + 1);
      // 진행 방향 화살표
      const q = st[Math.min(1, st.length - 1)], a = Math.atan2(q[1] - st[0][1], q[0] - st[0][0]);
      ctx.save(); ctx.translate(px(st[0][0] + Math.cos(a) * (13 + b)), px(st[0][1] + Math.sin(a) * (13 + b))); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(px(4), 0); ctx.lineTo(px(-3), px(-4)); ctx.lineTo(px(-3), px(4)); ctx.closePath(); ctx.fillStyle = '#4f6df0'; ctx.fill(); ctx.restore();
    }
    // 아이가 그린 선
    if (ink.length > 1) { ctx.save(); if (shake > 0) ctx.translate(Math.sin(now / 25) * 3, 0); ctx.beginPath(); ink.forEach((q, j) => (j ? ctx.lineTo(px(q[0]), px(q[1])) : ctx.moveTo(px(q[0]), px(q[1])))); ctx.strokeStyle = shake > 0 ? '#f59aa8' : '#ff7a59'; ctx.lineWidth = px(9); ctx.stroke(); ctx.restore(); }
    if (shake > 0) shake--;
    raf = requestAnimationFrame(frame);
  }
  function move(b) {
    const cp = cps[si]; if (!cp) return;
    if (p < 0) { for (let j = 0; j < Math.min(3, cp.length); j++) if (Math.hypot(b[0] - cp[j][0], b[1] - cp[j][1]) < R) { p = j; break; } return; }
    for (let j = p; j < Math.min(cp.length, p + 7); j++) if (Math.hypot(b[0] - cp[j][0], b[1] - cp[j][1]) < R) p = Math.max(p, j);
    if (p >= cp.length - 2) finishStroke();
  }
  function finishStroke() {
    si++; p = -1; ink = []; drawing = false; sfx.ok();
    if (si >= strokes.length) { onDone(); }
  }
  function down(e) {
    if (si >= strokes.length) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); drawing = true;
    const b = toBox(e), cp = cps[si];
    if (p >= 0 && Math.hypot(b[0] - cp[p][0], b[1] - cp[p][1]) < R + 4) { /* 이어서 그리기 */ } else { p = -1; ink = []; }
    ink.push(b); move(b);
  }
  function mv(e) { if (!drawing) return; e.preventDefault(); const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const ev of (evs.length ? evs : [e])) { const b = toBox(ev); ink.push(b); move(b); if (si >= strokes.length) break; } }
  function up() { if (!drawing) return; drawing = false; if (si < strokes.length && p < cps[si].length - 2) { if (p < 0 || ink.length > 4) { shake = 14; sfx.no(); if (p < 3) { ink = []; p = -1; } } } }
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  size(); const ro = new ResizeObserver(() => size()); ro.observe(cv); raf = requestAnimationFrame(frame);
  return { destroy() { cancelAnimationFrame(raf); ro.disconnect(); } };
}

/* ---------- 별·칭찬 ---------- */
function addStars(n) {
  const before = unlockedFriends().length; S.stars += n; save();
  const after = unlockedFriends();
  const el = document.querySelector('.stars b'); if (el) el.textContent = S.stars;
  sfx.star();
  if (after.length > before) { const f = after[after.length - 1]; setTimeout(() => newFriend(f), 900); }
}
function celebrate(text) {
  const t = text || pick(PRAISE);
  const f = curFriend(); const o = document.createElement('div'); o.className = 'cele';
  o.innerHTML = `${mascot(f.id, 150, 'cheer')}<div class="bubble big">${esc(t)}</div>` + Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--d:${(i % 5) * 0.12}s">${['⭐', '✨', '🎈', '🌟'][i % 4]}</i>`).join('');
  document.body.appendChild(o); speak(t); setTimeout(() => o.remove(), 1700);
}
function newFriend(f) {
  const o = document.createElement('div'); o.className = 'cele new'; o.innerHTML = `${mascot(f.id, 170, 'cheer')}<div class="bubble big">새 친구 ${esc(f.name)}!</div>`;
  o.onclick = () => o.remove(); document.body.appendChild(o); speak(`새 친구 ${f.name}`); setTimeout(() => o.remove(), 2600);
}

/* ---------- 글자 만들기 ---------- */
let sy = { c: 'ㄱ', v: 'ㅏ' };
function syll() {
  const cs = CONS.map((x) => x.c), vs = VOWS.map((x) => x.c), ch = compose(sy.c, sy.v);
  $app.innerHTML = topbar(backBtn(), '글자 만들기') + `<main class="syll">
    <div class="eq"><div class="slot s1">${sy.c}</div><span class="op">+</span><div class="slot s2">${sy.v}</div><span class="op">=</span><button class="slot res" id="res" data-act="say" data-t="${ch}">${ch}</button></div>
    <p class="hint">자음과 모음을 눌러 보세요</p>
    <div class="row-label">자음</div><div class="chips">${cs.map((c) => `<button class="chip ${c === sy.c ? 'on' : ''}" data-act="pc" data-c="${c}">${c}</button>`).join('')}</div>
    <div class="row-label">모음</div><div class="chips">${vs.map((v) => `<button class="chip v ${v === sy.v ? 'on' : ''}" data-act="pv" data-c="${v}">${v}</button>`).join('')}</div>
    <div class="row-label">${sy.c} 로 시작하는 글자</div><div class="chips">${vs.map((v) => `<button class="chip g" data-act="say" data-t="${compose(sy.c, v)}">${compose(sy.c, v)}</button>`).join('')}</div>
  </main>`;
}
function popResult() { const r = document.getElementById('res'); if (r) { r.classList.remove('pop'); void r.offsetWidth; r.classList.add('pop'); } speak(compose(sy.c, sy.v)); sfx.tap(); }

/* ---------- 단어 놀이 ---------- */
let G = null;
function words() {
  $app.innerHTML = topbar(backBtn(), '단어 놀이') + `<main class="menu-grid one">
    <button class="big m6" data-act="game" data-tier="1"><span class="gl">🐰 🍎</span><b>쉬운 단어</b><small>받침 없는 글자</small></button>
    <button class="big m7" data-act="game" data-tier="2"><span class="gl">🏠 ⭐</span><b>조금 더 어려운 단어</b><small>받침이 있는 글자</small></button></main>`;
}
function startGame(tier) {
  const pool = WORDS.filter((w) => w[2] <= tier); const qs = shuffle(pool).slice(0, 8);
  G = { tier, qs, i: 0, ok: 0, locked: false }; go('game', null, false);
}
function game() {
  if (!G) return go('words', null, false);
  if (G.i >= G.qs.length) {
    const st = G.ok >= 6 ? 3 : G.ok >= 4 ? 2 : 1; if (G.ok) addStars(st);
    $app.innerHTML = topbar(backBtn('words'), '단어 놀이') + `<main class="result">${mascot(curFriend().id, 160, 'cheer')}<div class="bubble big">${G.ok}개 맞혔어요!</div><div class="bigstars">${'⭐'.repeat(st)}</div><div class="row"><button class="nav" data-act="game" data-tier="${G.tier}">한 번 더</button><button class="nav" data-act="back" data-to="words">그만하기</button></div></main>`;
    speak(`${G.ok}개 맞혔어요`); G = null; return;
  }
  const q = G.qs[G.i], pool = WORDS.filter((w) => w[0] !== q[0] && w[2] <= G.tier);
  const same = shuffle(pool.filter((w) => w[0].length === q[0].length)); const others = shuffle(pool);
  const wrong = [...same, ...others].filter((w, k, a) => a.findIndex((x) => x[0] === w[0]) === k).slice(0, 2);
  const choices = shuffle([q, ...wrong]);
  $app.innerHTML = topbar(backBtn('words'), `${G.i + 1} / ${G.qs.length}`) + `<main class="game">
    <button class="pic" data-act="say" data-t="${esc(q[0])}" aria-label="그림 누르면 소리가 나요"><span>${q[1]}</span><i>🔊</i></button>
    <p class="hint">무슨 단어일까요?</p>
    <div class="choices">${choices.map((c) => `<button class="choice" data-act="pickw" data-w="${esc(c[0])}">${esc(c[0])}</button>`).join('')}</div></main>`;
  setTimeout(() => speak(q[0]), 300);
}
function pickWord(btn) {
  if (!G || G.locked) return; const q = G.qs[G.i];
  if (btn.dataset.w === q[0]) {
    G.locked = true; G.ok++; btn.classList.add('right'); sfx.ok(); speak(`${q[0]}! ${pick(PRAISE)}`); S.wordsOk++; save();
    setTimeout(() => { G.i++; G.locked = false; game(); }, 1300);
  } else { btn.classList.add('wrong'); sfx.no(); speak(pick(RETRY)); setTimeout(() => btn.classList.remove('wrong'), 600); }
}

/* ---------- 내 친구들 ---------- */
function friends() {
  const next = FRIENDS.find((f) => S.stars < f.need);
  $app.innerHTML = topbar(backBtn(), '내 친구들') + `<main class="friends">${FRIENDS.map((f) => { const on = S.stars >= f.need; return `<button class="fr ${on ? '' : 'lock'}" data-act="${on ? 'say' : 'none'}" data-t="${esc(f.name)}"><div class="av">${mascot(f.id, 96, on ? 'happy' : 'happy')}${on ? '' : '<i>🔒</i>'}</div><b>${on ? esc(f.name) : '?'}</b>${on ? '' : `<small>⭐ ${f.need}</small>`}</button>`; }).join('')}</main>
    <p class="hint center">${next ? `별 ${next.need - S.stars}개를 더 모으면 새 친구를 만나요!` : '모든 친구를 만났어요!'}</p>`;
}

/* ---------- 부모님 메뉴 ---------- */
function gate() {
  return new Promise((done) => {
    const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4);
    const ov = document.createElement('div'); ov.className = 'gate';
    ov.innerHTML = `<div class="gate-box" role="dialog" aria-modal="true" aria-label="부모 확인"><b>부모님 확인</b><p>어른이 풀어 주세요</p><div class="q">${a} × ${b} = ?</div><input id="gi" type="text" inputmode="numeric" autocomplete="off" aria-label="정답"><div class="row"><button class="nav" id="gn">취소</button><button class="nav primary" id="go">확인</button></div></div>`;
    document.body.appendChild(ov); const inp = ov.querySelector('#gi'); inp.focus();
    const end = (r) => { ov.remove(); done(r); };
    ov.querySelector('#gn').onclick = () => end(false);
    ov.querySelector('#go').onclick = () => { if (+inp.value.trim() === a * b) end(true); else inp.value = ''; };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ov.querySelector('#go').click(); });
  });
}
function parent() {
  $app.innerHTML = topbar(backBtn(), '부모님 메뉴') + `<main class="parent">
    <section class="card"><div class="set"><label for="snd">소리 켜기</label><input id="snd" type="checkbox" ${S.sound ? 'checked' : ''}></div>
      <div class="set"><label for="rate">말하는 속도</label><input id="rate" type="range" min="0.5" max="1.1" step="0.05" value="${S.rate}"></div>
      <button class="nav" data-act="say" data-t="가나다라마바사">소리 들어 보기</button></section>
    <section class="card"><b>학습 기록</b><p>별 ${S.stars}개 · 따라 쓴 글자 ${Object.keys(S.traced).length}개 · 맞힌 단어 ${S.wordsOk}개</p><button class="nav danger" data-act="reset">기록 지우기</button></section>
    <section class="card about"><b>개인정보</b><p>이 앱은 이름, 위치, 사진 등을 수집하지 않아요. 기록은 이 기기 안에만 저장되고 광고나 추적이 없어요.</p><p class="sub">한글 친구 ${APP_VERSION} · 캐릭터와 글자 모양은 직접 만들었어요. 소리는 기기의 한국어 음성을 사용해요.</p></section></main>`;
}

/* ---------- 이벤트 ---------- */
$app.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-act]'); if (!t) return; const a = t.dataset.act;
  if (a === 'back') { const to = t.dataset.to || 'home'; stopTracer(); if (to.startsWith('picker')) { param = to.endsWith('vow') ? 'vow' : 'cons'; view = 'picker'; return render(); } view = to; if (to === 'home') param = null; return render(); }
  if (a === 'go') { sfx.tap(); return go(t.dataset.v); }
  if (a === 'picker') { sfx.tap(); return go('picker', t.dataset.k); }
  if (a === 'letter') { sfx.tap(); letterTab = 'see'; return go('letter', { k: t.dataset.k, i: +t.dataset.i }); }
  if (a === 'tab') { letterTab = t.dataset.t; return letter(); }
  if (a === 'step') { param = { k: param.k, i: param.i + +t.dataset.d }; return letter(); }
  if (a === 'replay') { const s = document.getElementById('stage'); const { k, i } = param; s.innerHTML = seeHtml((k === 'cons' ? CONS : VOWS)[i]); return; }
  if (a === 'say') { speak(t.dataset.t); sfx.tap(); return; }
  if (a === 'pc') { sy.c = t.dataset.c; syll(); return popResult(); }
  if (a === 'pv') { sy.v = t.dataset.c; syll(); return popResult(); }
  if (a === 'game') return startGame(+t.dataset.tier);
  if (a === 'pickw') return pickWord(t);
  if (a === 'parent') { if (await gate()) go('parent'); return; }
  if (a === 'reset') { if (confirm('별과 기록이 모두 지워져요. 계속할까요?')) { S = defaults(); save(); toast('지웠어요'); go('home', null, false); } return; }
});
$app.addEventListener('change', (e) => { if (e.target.id === 'snd') { S.sound = e.target.checked; save(); } if (e.target.id === 'rate') { S.rate = +e.target.value; save(); } });
function toast(m) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 1600); }

render();
if ('serviceWorker' in navigator && !NATIVE) { navigator.serviceWorker.register('sw.js').catch(() => {}); }
