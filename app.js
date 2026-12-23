'use strict';
/* 한글 친구 — 유아용 한글 익히기. 서버 없이 이 기기에만 저장합니다. */
const KEY = 'hangulapp.v1';
const APP_VERSION = 'v38'; // sw.js의 VERSION과 같게 유지
const CFG = window.APP_CONFIG || {};
const NATIVE = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
const plugin = (n) => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[n]) || null;
const $app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- 저장 ---------- */
const defaults = () => ({ stars: 0, traced: {}, wordsOk: 0, rate: 0.85, voice: '', sound: true, seenFriends: 1, buddy: '', wrote: {} });
let S = (() => { try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return defaults(); } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } };

/* ---------- 소리(TTS) ---------- */
let koVoice = null;
const pickVoice = () => {
  const vs = (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter((v) => /^ko/i.test(v.lang));
  // 자연스러운 음성 우선: 신경망/온라인/구글/여성 한국어 음성 이름이 있으면 먼저 고름
  const score = (v) => (/neural|online|natural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 3 : 0) + (/sunhi|yuna|heami|seoyeon|female|여/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1);
  koVoice = (S && S.voice && vs.find((v) => v.name === S.voice)) || vs.sort((x, y) => score(y) - score(x))[0] || null;
};
if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
// 친구마다 목소리 높이가 달라요(곰은 굵게, 병아리는 높고 귀엽게)
const VOICE = { bunny: 1.2, bear: 0.9, chick: 1.25, cat: 1.15, dog: 1.0, panda: 0.95, fox: 1.1, frog: 1.05 };
// 글자 이름은 천천히 또박또박(속도만 늦춤)
const slowText = (s) => s; // 끊어 읽지 않고 이름 그대로, 속도만 늦춥니다
let spkTok = 0;
// 미리 녹음한 구글 목소리(voices/): S.voice 가 '' 이면 첫 번째, 'g:이름' 이면 그 목소리. 기기 목소리를 고르면 쓰지 않고, 녹음에 없는 말은 기기 TTS로 대신합니다.
let VM = null, curAudio = null;
fetch('voices/manifest.json').then((r) => (r.ok ? r.json() : null)).then((m) => { if (m && m.voices && m.voices.length) { VM = { voices: m.voices, texts: new Map(Object.entries(m.texts)) }; if (view === 'parent') parent(); } }).catch(() => {});
const recVoice = () => (VM && (!S.voice ? VM.voices[0].id : S.voice.startsWith('g:') ? (VM.voices.find((v) => 'g:' + v.id === S.voice) || {}).id : null)) || null;
const warmed = new Set();
function warm(texts) { const rid = recVoice(); if (!rid) return; for (const t of texts) { const f = VM.texts.get(t); if (!f) continue; const u = `voices/${rid}/${f}.mp3`; if (warmed.has(u)) continue; warmed.add(u); fetch(u).catch(() => {}); } } // 화면에 있는 말을 미리 받아 두어 누르자마자 나게
function playRec(id, text, rate) {
  return new Promise((ok) => {
    const a = new Audio(`voices/${id}/${VM.texts.get(text)}.mp3`); a.preservesPitch = true; a.playbackRate = Math.max(0.5, Math.min(1.25, rate));
    if (curAudio) curAudio.pause(); curAudio = a; let started = false;
    const dog = setTimeout(() => { if (!started) { a.pause(); ok(false); } }, 700); // 700ms 안에 시작 못 하면 기기 목소리로 대신(소리가 안 나는 일 방지)
    a.onplaying = () => { started = true; clearTimeout(dog); }; a.onended = () => ok(true); a.onerror = () => { clearTimeout(dog); ok(false); };
    a.play().catch(() => { clearTimeout(dog); ok(false); });
  });
}
let lastSay = { t: '', at: 0 };
async function speak(text, who, slow) {
  if (slow) text = slowText(text);
  if (!S.sound || !text) return;
  const nowT = performance.now(); if (lastSay.t === text && nowT - lastSay.at < 700) return; lastSay = { t: text, at: nowT }; // 누르자마자 나온 소리를 클릭 때 또 내지 않음
  const pitch = Math.min(1.25, VOICE[who || curFriend().id] || 1.1), rate = slow ? Math.max(0.4, S.rate * 0.62) : S.rate;
  const rid = recVoice(); ++spkTok;
  if (rid && VM.texts.has(text)) { if (window.speechSynthesis) speechSynthesis.cancel(); if (await playRec(rid, text, rate)) return; lastSay.at = 0; }
  const tts = NATIVE ? plugin('TextToSpeech') : null;
  if (tts) { try { await tts.stop(); await tts.speak({ text, lang: 'ko-KR', rate, pitch, volume: 1 }); } catch (e) { /* ignore */ } return; }
  if (!window.speechSynthesis) return;
  const busy = speechSynthesis.speaking || speechSynthesis.pending; speechSynthesis.cancel(); if (speechSynthesis.paused) speechSynthesis.resume();
  const my = ++spkTok; if (busy) { await new Promise((r) => setTimeout(r, 40)); if (my !== spkTok) return; } // 안드로이드 크롬은 cancel 직후 바로 말하면 소리가 씹힐 때가 있음
  const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = rate; u.pitch = pitch; if (koVoice) u.voice = koVoice;
  speechSynthesis.speak(u);
}
// 효과음: 오디오 파일 없이 만든 만화 같은 소리(음이 미끄러지고 떨리는 소리)
let AC = null;
let MS = null;
function master() { if (!MS || MS.ctx !== AC) { const lp = AC.createBiquadFilter(), g = AC.createGain(); lp.type = 'lowpass'; lp.frequency.value = 1800; lp.Q.value = 0.5; g.gain.value = 0.7; lp.connect(g); g.connect(AC.destination); MS = lp; MS.ctx = AC; } return MS; }
function note(f0, f1, at, dur, o = {}) {
  const t = AC.currentTime + at, os = AC.createOscillator(), g = AC.createGain(), fl = AC.createBiquadFilter();
  os.type = o.type || 'triangle'; os.frequency.setValueAtTime(f0, t); os.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur * (o.glide || 1));
  if (o.bp) { fl.type = 'bandpass'; fl.Q.value = 3; fl.frequency.setValueAtTime(o.bp[0], t); fl.frequency.exponentialRampToValueAtTime(o.bp[1], t + dur); } else { fl.type = 'lowpass'; fl.frequency.value = o.lp || 5000; }
  const v = (o.v || 0.25) * (o.bp ? 2.6 : 1), a = o.att || 0.02;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, dur * 0.6)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (o.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = o.vib; lg.gain.value = f0 * 0.05; l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + dur + 0.05); }
  if (o.trem) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = o.trem; lg.gain.value = v * 0.5; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + dur + 0.05); }
  os.connect(fl); fl.connect(g); g.connect(master()); os.start(t); os.stop(t + dur + 0.05);
}
// 무료(CC0) 효과음 파일: sounds/이름-1~4.mp3 (4가지 중 번갈아 재생). 못 불러오면 아래의 합성음으로 대신합니다.
const BUF = {};
const SAMPLES = ['ding-correct', 'victory', 'level-complete', 'star', 'dog-bark', 'cat-meow', 'frog-croak', 'chirp', 'growl-small', 'bonk', 'jump-cartoon', 'creature-hurt', 'error', 'pop'];
(function loadSamples() {
  let dc; try { dc = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 32000); } catch (e) { return; }
  for (const n of SAMPLES) for (let v = 1; v <= 4; v++) {
    fetch(`sounds/${n}-${v}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((ab) => new Promise((ok, no) => dc.decodeAudioData(ab, ok, no))).then((b) => { (BUF[n] = BUF[n] || []).push(b); }).catch(() => {});
  }
})();
function sample(name, at = 0, rate = 1, gain = 0.9) {
  const bs = BUF[name]; if (!bs || !bs.length) return 0;
  const b = bs[Math.floor(Math.random() * bs.length)], src = AC.createBufferSource(), g = AC.createGain();
  src.buffer = b; src.playbackRate.value = rate; g.gain.value = gain; src.connect(g); g.connect(master()); src.start(AC.currentTime + at);
  return b.duration / rate;
}
function play(seq) {
  if (!S.sound) return;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); seq(); } catch (e) { /* ignore */ }
}
// 캐릭터마다 다른 울음소리. m>1이면 신나는(높은) 소리, m<1이면 시무룩한(낮고 느린) 소리. 끝나는 시각을 돌려줌
const CRY = { bunny: ['jump-cartoon', 1], bear: ['growl-small', 1], chick: ['chirp', 3], cat: ['cat-meow', 1], dog: ['dog-bark', 1], panda: ['bonk', 2], fox: ['creature-hurt', 1], frog: ['frog-croak', 2] };
function cry(kind, m = 1, at = 0) {
  const sad = m < 1, s = sad ? 1.35 : 1, cr = CRY[kind];
  if (cr && BUF[cr[0]]) { let t = at; for (let k = 0; k < cr[1]; k++) t += sample(cr[0], t, sad ? 0.8 : 1.0) + 0.12; return t; }
  switch (kind) {
    case 'bunny': { for (let k = 0; k < 3; k++) note(520 * m, 880 * m, at + k * 0.22 * s, 0.2 * s, { type: 'sine', vib: 8, v: 0.28 }); return at + 0.62 * s; }
    case 'bear': note(150 * m, 230 * m, at, 0.5 * s, { type: 'sawtooth', lp: 650, vib: 5, v: 0.3, glide: 0.5 }); note(230 * m, 130 * m, at + 0.5 * s, 0.45 * s, { type: 'sawtooth', lp: 600, vib: 5, v: 0.28 }); return at + 0.95 * s;
    case 'chick': { for (let k = 0; k < 4; k++) { note(900 * m, 1300 * m, at + k * 0.22 * s, 0.1 * s, { type: 'sine', v: 0.22 }); note(1300 * m, 950 * m, at + k * 0.22 * s + 0.1 * s, 0.1 * s, { type: 'sine', v: 0.22 }); } return at + 0.8 * s; }
    case 'cat': note(330 * m, 560 * m, at, 0.8 * s, { type: 'sawtooth', bp: [700, 1500], v: 0.34, vib: 7, glide: 0.45 }); note(560 * m, 300 * m, at + 0.8 * s, 0.35 * s, { type: 'sawtooth', bp: [1500, 600], v: 0.28 }); return at + 1.15 * s;
    case 'dog': { for (let k = 0; k < 2; k++) { note(330 * m, 170 * m, at + k * 0.3 * s, 0.22 * s, { type: 'sawtooth', lp: 1000, v: 0.34, att: 0.005 }); } return at + 0.55 * s; }
    case 'panda': { for (let k = 0; k < 3; k++) note((520 - k * 60) * m, (330 - k * 40) * m, at + k * 0.22 * s, 0.26 * s, { type: 'sine', v: 0.4, att: 0.004 }); note(220 * m, 200 * m, at + 0.1, 0.7 * s, { type: 'triangle', v: 0.1, vib: 4 }); return at + 0.68 * s; }
    case 'fox': { for (let k = 0; k < 2; k++) { note(520 * m, 1000 * m, at + k * 0.34 * s, 0.17 * s, { type: 'sawtooth', bp: [1000, 1700], v: 0.3, vib: 10 }); note(1000 * m, 560 * m, at + k * 0.34 * s + 0.17 * s, 0.14 * s, { type: 'sawtooth', bp: [1700, 900], v: 0.26 }); } return at + 0.7 * s; }
    case 'frog': { for (let k = 0; k < 2; k++) note(110 * m, 190 * m, at + k * 0.38 * s, 0.34 * s, { type: 'square', lp: 700, trem: 28, v: 0.3, glide: 0.7 }); return at + 0.68 * s; }
    default: { const f = 340 * (VOICE[kind] || 1.5) / 1.5; note(f * m, f * 1.6 * m, at, 0.35 * s, { type: 'triangle', vib: 9, v: 0.28 }); note(f * 1.6 * m, f * m, at + 0.35 * s, 0.35 * s, { type: 'triangle', vib: 9, v: 0.26 }); return at + 0.7 * s; }
  }
}
const buddy = () => curFriend().id;
// 반짝이는 팡파르(길고 또렷하게): 도-미-솔-도 올라간 뒤 화음
function fanfare(at = 0) {
  if (BUF['ding-correct']) { sample('ding-correct', at); return at + 1; }
  [392, 494, 587, 784].forEach((f, k) => note(f, f, at + k * 0.14, 0.4, { v: 0.2 }));
  [784, 988, 1175].forEach((f) => note(f, f, at + 0.62, 0.9, { v: 0.14, type: 'sine' }));
  [1175, 1319, 1568, 1319, 1568, 1760].forEach((f, k) => note(f, f, at + 0.7 + k * 0.1, 0.25, { v: 0.05, type: 'sine' }));
  return at + 1.6;
}
const sfx = {
  tap: (who) => play(() => { const k = who || buddy(); cry(k, 1.1, 0); }),
  ok: (who) => play(() => { const e = cry(who || buddy(), 1.12, 0); fanfare(e * 0.7); }),
  no: (who) => play(() => { const e = cry(who || buddy(), 0.72, 0); if (BUF.error) { sample('error', e, 1, 0.6); return; } note(420, 300, e, 0.3, { type: 'triangle', v: 0.2, vib: 10 }); note(330, 190, e + 0.3, 0.55, { type: 'triangle', v: 0.2, vib: 10 }); }),
  star: () => play(() => { if (BUF.star) { sample('star'); return; } [784, 988, 1175, 1568].forEach((f, k) => note(f, f, k * 0.09, 0.55, { type: 'sine', v: 0.14 })); }),
  cheer: (who) => play(() => { if (BUF.victory) { const e = cry(who || buddy(), 1, 0), e2 = cry(who || buddy(), 1.05, e + 0.1); sample('victory', e2 * 0.55); return; } const e = cry(who || buddy(), 1.12, 0); const e2 = cry(who || buddy(), 1.25, e); fanfare(e2 * 0.68); }),
  stroke: (who) => play(() => { cry(who || buddy(), 1.25, 0); note(988, 988, 0.1, 0.4, { type: 'sine', v: 0.1 }); }),
  oops: (who) => play(() => { cry(who || buddy(), 0.68, 0); }),
  pick: (who) => play(() => { cry(who || buddy(), 1, 0); }),
  pop: () => play(() => { if (BUF.pop) { sample('pop', 0, 1, 0.5); return; } note(700, 420, 0, 0.1, { type: 'sine', v: 0.1 }); }),
};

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
    : ex.map((x) => `<g class="eye"><ellipse cx="${x}" cy="${eyeY}" rx="5.2" ry="6.4" fill="${ink}"/><circle cx="${x + 1.8}" cy="${eyeY - 2.4}" r="1.8" fill="#fff"/></g>`).join('');
  const nose = kind === 'chick' ? `<path d="M54 76 L66 76 L60 85 Z" fill="#ff9a3c" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`
    : kind === 'frog' ? '' : kind === 'cat' ? `<path d="M56 76 L64 76 L60 81 Z" fill="#ff8aa0"/>` : `<ellipse cx="60" cy="76" rx="5.5" ry="4" fill="${ink}"/>`;
  const mouth = kind === 'chick' ? '' : mood === 'cheer' ? `<path d="M50 84 Q60 98 70 84 Z" fill="#c4495a" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/>` : `<path d="M52 85 Q60 92 68 85" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;
  const cheeks = `<circle cx="36" cy="80" r="6.5" fill="#ff9db4" opacity=".55"/><circle cx="84" cy="80" r="6.5" fill="#ff9db4" opacity=".55"/>`;
  const whisk = kind === 'cat' ? `<path d="M24 72 L40 76 M24 82 L40 80 M96 72 L80 76 M96 82 L80 80" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>` : '';
  return `<svg class="mascot" viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="캐릭터">${back}${head}${front}${cheeks}${eyes}${nose}${mouth}${whisk}</svg>`;
}
const friendOf = (i) => FRIENDS[i % FRIENDS.length];
const unlockedFriends = () => FRIENDS.filter((f) => S.stars >= f.need);
const curFriend = () => { const u = unlockedFriends(); return u.find((f) => f.id === S.buddy) || u[0] || FRIENDS[0]; };

/* ---------- 아이콘(직접 그린 선 아이콘) ---------- */
const IC = {
  home: '<path d="M3.5 11 12 4l8.5 7v8.5a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>',
  letters: '<text x="12" y="17.5" text-anchor="middle" font-size="15" font-family="Jua,sans-serif" fill="currentColor" stroke="none">가</text>',
  build: '<path d="M9 4.5a2 2 0 1 1 4 0V6h4.5v4.5H19a2 2 0 1 1 0 4h-1.5V19H13v-1.5a2 2 0 1 0-4 0V19H4.5v-4.5H6a2 2 0 1 0 0-4H4.5V6H9z"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5.5 3.5-5.5 3.5z" fill="currentColor"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/>',
  back: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>',
  speaker: '<path d="M4 9.5v5h3.5L12.5 19V5L7.5 9.5z" fill="currentColor"/><path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.4a8 8 0 0 1 0 11.2"/>',
  replay: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 4.5V8H8"/>',
  star: '<path d="m12 2.8 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3L2.8 9.5l6.4-.9z" fill="currentColor"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2.1 2.1M15.9 15.9 18 18M18 6l-2.1 2.1M8.1 15.9 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', lock: '<rect x="5.5" y="11" width="13" height="9" rx="2.5"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11"/>',
  pencil: '<path d="m4 20 4-1 10.5-10.5-3-3L5 16z"/><path d="m14 7 3 3"/>', eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
};
const ic = (n, s = 24) => `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

/* ---------- 화면 공통 ---------- */
let view = 'home', param = null, pickTab = 'cons';
function go(v, p = null, push = true) { view = v; param = p; if (push && v !== 'home') history.pushState({ v, p }, ''); render(); window.scrollTo(0, 0); }
window.addEventListener('popstate', (e) => { const s = e.state; if (s && s.v) { view = s.v; param = s.p; } else { view = 'home'; param = null; } render(); });
const backBtn = (to = 'home') => `<button class="round-btn" data-act="back" data-to="${to}" aria-label="뒤로">${ic('back', 26)}</button>`;
const starBadge = () => `<div class="stars" aria-label="별 ${S.stars}개">${ic('star', 22)}<b>${S.stars}</b></div>`;
const topbar = (left, title) => `<header class="top">${left || '<span class="spacer"></span>'}<h1>${title}</h1>${starBadge()}</header>`;
const NAV = [['home', 'home', '홈'], ['picker', 'letters', '글자'], ['syll', 'build', '만들기'], ['words', 'play', '놀이'], ['friends', 'heart', '친구']];
const navBar = () => `<nav class="nav-bar" aria-label="메뉴">${NAV.map(([v, i, l]) => `<button class="nv ${view === v || (v === 'words' && view === 'wlist') ? 'on' : ''}" data-act="nav" data-v="${v}">${ic(i, 26)}<span>${l}</span></button>`).join('')}</nav>`;
function shell(html, nav = true) { $app.innerHTML = `<div class="screen ${nav ? 'has-nav' : ''}">${html}</div>${nav ? navBar() : ''}`; }
function render() { setTimeout(() => { if (VM) warm([...document.querySelectorAll('[data-t]')].map((el) => el.dataset.t)); }, 0); ({ home, picker, letter, syll, words, game, friends, parent, wlist, wwrite, audit }[view] || home)(); }
const nextLetter = () => { for (const [k, L] of [['cons', CONS], ['vow', VOWS]]) { const i = L.findIndex((x) => !S.traced[x.c]); if (i >= 0) return { k, i, l: L[i] }; } return { k: 'cons', i: 0, l: CONS[0] }; };

/* ---------- 홈 ---------- */
function home() {
  const f = curFriend(), n = nextLetter(), done = Object.keys(S.traced).length, total = CONS.length + VOWS.length;
  shell(`<header class="top home-top"><div><p class="eyebrow">안녕하세요!</p><h1 class="hello-t">오늘도 한글 놀이</h1></div>${starBadge()}</header>
    <section class="hero"><div class="hero-txt"><p class="hero-k">이어서 해 볼까요?</p><h2><span class="hl">${n.l.c}</span> ${n.l.name}</h2>
      <button class="cta" data-act="resume" data-k="${n.k}" data-i="${n.i}">${ic('pencil', 22)} 써 보기</button>
      <div class="prog" aria-label="진행 ${done}/${total}"><i style="width:${Math.round((done / total) * 100)}%"></i></div><small>${done} / ${total} 글자</small></div>
      <div class="hero-art">${mascot(f.id, 150, 'cheer')}</div></section>
    <h3 class="sec">놀이 고르기</h3>
    <main class="bento">
      <button class="card c1" data-act="picker" data-k="cons"><span class="gl">ㄱ</span><b>자음</b><small>${CONS.length}개</small></button>
      <button class="card c2" data-act="picker" data-k="vow"><span class="gl">ㅏ</span><b>모음</b><small>${VOWS.length}개</small></button>
      <button class="card c3" data-act="go" data-v="syll"><span class="gl">가</span><b>글자 만들기</b><small>소리 합치기</small></button>
      <button class="card c4" data-act="go" data-v="words"><span class="gl em">🍎</span><b>단어 놀이</b><small>그림 보고 맞히기</small></button>
    </main>
    <button class="friends-strip" data-act="go" data-v="friends"><div class="av-row">${unlockedFriends().slice(0, 5).map((x) => `<span>${mascot(x.id, 44)}</span>`).join('')}</div><b>내 친구들 ${unlockedFriends().length}/${FRIENDS.length}</b>${ic('next', 22)}</button>
    <button class="parent-link" data-act="parent" aria-label="부모님 메뉴">${ic('gear', 22)}</button>`);
}

/* ---------- 글자 고르기 ---------- */
function picker() {
  if (param === 'cons' || param === 'vow') { pickTab = param; param = null; }
  const isC = pickTab === 'cons', list = isC ? CONS : VOWS;
  shell(topbar(null, '글자') + `<div class="seg" role="tablist"><button class="${isC ? 'on' : ''}" data-act="ptab" data-k="cons">자음</button><button class="${!isC ? 'on' : ''}" data-act="ptab" data-k="vow">모음</button></div>
    <main class="tiles">${list.map((l, i) => `<button class="tile t${i % 7}" data-act="letter" data-k="${pickTab}" data-i="${i}" aria-label="${esc(l.name)}"><span class="g">${l.c}</span>${S.traced[l.c] ? `<i class="done">${ic('check', 16)}</i>` : ''}</button>`).join('')}</main>`);
}

/* ---------- 글자 하나 ---------- */
let tracer = null, letterTab = 'see';
function letter() {
  const { k, i } = param, L = k === 'cons' ? CONS : VOWS, l = L[i];
  const say = l.say || l.name;
  shell(topbar(backBtn('picker-' + k), k === 'cons' ? '자음' : '모음') + `
    <div class="seg" role="tablist"><button class="${letterTab === 'see' ? 'on' : ''}" data-act="tab" data-t="see">${ic('eye', 20)} 보기</button><button class="${letterTab === 'write' ? 'on' : ''}" data-act="tab" data-t="write">${ic('pencil', 20)} 써 보기</button></div>
    <main class="letter">
      <div class="stage" id="stage">${letterTab === 'see' ? seeHtml(l) : '<canvas id="cv" aria-label="따라 쓰기 칸"></canvas>'}</div>
      <div class="ctrl"><button class="circle" data-act="step" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="이전 글자">${ic('back', 26)}</button>
        <button class="speak" data-act="say" data-slow="1" data-t="${esc(say)}">${ic('speaker', 26)}<span>${esc(l.c)} <em>${esc(k === 'cons' ? l.name : l.say)}</em></span></button>
        <button class="circle" data-act="step" data-d="1" ${i === L.length - 1 ? 'disabled' : ''} aria-label="다음 글자">${ic('next', 26)}</button></div>
      <button class="wordchip" data-act="say" data-t="${esc(l.ex[0])}"><span class="em">${l.ex[1]}</span><b>${esc(l.ex[0])}</b>${ic('speaker', 20)}</button>
    </main>`, false);
  if (letterTab === 'write') startTracer(l); else stopTracer();
  setTimeout(() => speak(say, null, true), 120); // 보기·써 보기 모두 들어가자마자 읽어 줌
}
function seeHtml(l) {
  let d = 0;
  const paths = l.strokes.map((st, n) => {
    const len = st.reduce((s, p, j) => (j ? s + Math.hypot(p[0] - st[j - 1][0], p[1] - st[j - 1][1]) : 0), 0);
    const delay = d; d += 0.9 + len / 120;
    return `<polyline class="anim" points="${st.map((p) => p.join(',')).join(' ')}" style="--len:${len.toFixed(0)};--delay:${delay.toFixed(2)}s" pathLength="${len.toFixed(0)}"/><g class="num" style="--delay:${delay.toFixed(2)}s"><circle cx="${st[0][0]}" cy="${st[0][1]}" r="6"/><text x="${st[0][0]}" y="${st[0][1] + 2.6}">${n + 1}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 100 100" class="see" role="img" aria-label="${esc(l.c)} 획순">${paths}</svg><button class="replay" data-act="replay" aria-label="다시 보기">${ic('replay', 24)}</button>`;
}

/* ---------- 따라 쓰기 ---------- */
function stopTracer() { if (tracer) { tracer.destroy(); tracer = null; } }
function startTracer(l) {
  stopTracer();
  const cv = document.getElementById('cv'); if (!cv) return;
  tracer = makeTracer(cv, l.strokes, () => {
    S.traced[l.c] = (S.traced[l.c] || 0) + 1; addStars(1); save();
    celebrate(); setTimeout(() => speak(l.say || l.name, null, true), 500); // 다 쓰면 이름을 다시 불러 줌
    const next = document.querySelector('.circle[data-d="1"]');
    setTimeout(() => { if (next && !next.disabled) next.classList.add('pulse'); }, 600);
  });
}
function makeTracer(cv, strokes, onDone, o = {}) {
  const sc = o.sc || 1;
  const ctx = cv.getContext('2d'); let W = 0, dpr = 1;
  const cps = strokes.map((st) => { const pts = []; for (let j = 1; j < st.length; j++) { const [x0, y0] = st[j - 1], [x1, y1] = st[j], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4)); for (let t = 0; t < n; t++) pts.push([x0 + (x1 - x0) * t / n, y0 + (y1 - y0) * t / n]); } pts.push(st[st.length - 1]); return pts; });
  let si = 0, p = -1, ink = [], drawing = false, shake = 0, raf = 0, t0 = performance.now();
  const R = o.R || 15; // 따라 그릴 때 허용 거리(0~100 상자 기준): 아이 손에 맞게 넉넉하게
  const size = () => { const r = cv.getBoundingClientRect(); dpr = window.devicePixelRatio || 1; W = Math.round(r.width); cv.width = W * dpr; cv.height = W * dpr; };
  const px = (x) => (x / 100) * W;
  const toBox = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]; };
  function path(st) { ctx.beginPath(); st.forEach((q, j) => (j ? ctx.lineTo(px(q[0]), px(q[1])) : ctx.moveTo(px(q[0]), px(q[1])))); }
  function frame(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, W);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let n = 0; n < strokes.length; n++) {
      if (n < si) { path(strokes[n]); ctx.strokeStyle = '#2EC4B6'; ctx.lineWidth = px(13 * sc); ctx.stroke(); continue; }
      path(strokes[n]); ctx.strokeStyle = n === si ? '#E4DFFF' : '#EFECFF'; ctx.lineWidth = px((o.focus && n !== si ? 4 : 15) * sc); ctx.stroke();
      path(strokes[n]); ctx.setLineDash([px(2.2), px(3.6)]); ctx.strokeStyle = n === si ? '#8F80FF' : '#C9C2F5'; ctx.lineWidth = px(1.6); ctx.stroke(); ctx.setLineDash([]);
    }
    // 현재 획: 시작점 안내(통통 튀는 점)와 번호
    if (si < strokes.length) {
      const st = strokes[si], b = Math.abs(Math.sin((now - t0) / 350)) * 2.2;
      ctx.beginPath(); ctx.arc(px(st[0][0]), px(st[0][1]), px((10 + b) * sc), 0, 7); ctx.fillStyle = 'rgba(108,92,231,.18)'; ctx.fill(); ctx.beginPath(); ctx.arc(px(st[0][0]), px(st[0][1]), px(6 * sc), 0, 7); ctx.fillStyle = '#6C5CE7'; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `400 ${px(7 * sc)}px Jua, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(si + 1), px(st[0][0]), px(st[0][1]) + 1);
      // 진행 방향 화살표
      const q = st[Math.min(1, st.length - 1)], a = Math.atan2(q[1] - st[0][1], q[0] - st[0][0]);
      ctx.save(); ctx.translate(px(st[0][0] + Math.cos(a) * (13 + b) * sc), px(st[0][1] + Math.sin(a) * (13 + b) * sc)); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(px(4 * sc), 0); ctx.lineTo(px(-3 * sc), px(-4 * sc)); ctx.lineTo(px(-3 * sc), px(4 * sc)); ctx.closePath(); ctx.fillStyle = '#6C5CE7'; ctx.fill(); ctx.restore();
    }
    // 아이가 그린 선
    if (ink.length > 1) { ctx.save(); if (shake > 0) ctx.translate(Math.sin(now / 25) * 3, 0); ctx.beginPath(); ink.forEach((q, j) => (j ? ctx.lineTo(px(q[0]), px(q[1])) : ctx.moveTo(px(q[0]), px(q[1])))); ctx.strokeStyle = shake > 0 ? '#FFB3BC' : '#FF7A8A'; ctx.lineWidth = px(9 * sc); ctx.stroke(); ctx.restore(); }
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
    si++; p = -1; ink = []; drawing = false; if (si < strokes.length) sfx.pop(); burstAt(cv, 10, 90); flash(cv.parentElement, 'glowc');
    if (si >= strokes.length) { onDone(); }
  }
  function down(e) {
    if (si >= strokes.length) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); drawing = true;
    const b = toBox(e), cp = cps[si];
    if (p >= 0 && Math.hypot(b[0] - cp[p][0], b[1] - cp[p][1]) < R + 4) { /* 이어서 그리기 */ } else { p = -1; ink = []; }
    ink.push(b); move(b);
  }
  function mv(e) { if (!drawing) return; e.preventDefault(); const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const ev of (evs.length ? evs : [e])) { const b = toBox(ev); ink.push(b); move(b); if (si >= strokes.length) break; } }
  function up() { if (!drawing) return; drawing = false; if (si < strokes.length && p < cps[si].length - 2) { if (p < 0 || ink.length > 4) { shake = 14; flash(cv.parentElement, 'oops'); if (p < 3) { ink = []; p = -1; } } } }
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  size(); const ro = new ResizeObserver(() => size()); ro.observe(cv); raf = requestAnimationFrame(frame);
  return { destroy() { cancelAnimationFrame(raf); ro.disconnect(); } };
}


/* ---------- 글자 색칠하며 따라 쓰기: 실제 글꼴 글자를 안내선으로 쓰고, 손가락으로 칠한 만큼 채워져요 ----------
   (자음·모음 조합이 어떤 글자든 글꼴 모양 그대로라서 비율이 틀어지지 않아요) */
function makePainter(cv, ch, onDone, onState) {
  const ctx = cv.getContext('2d'); let W = 0, dpr = 1, raf = 0, drawing = false, done = false, last = null, lastCov = 0, idle = performance.now();
  const gl = document.createElement('canvas'), pl = document.createElement('canvas'), tmp = document.createElement('canvas'); // 글자, 칠한 자국, 합성용
  const G = 100, gm = document.createElement('canvas'), pm = document.createElement('canvas'); gm.width = gm.height = pm.width = pm.height = G; // 채점용 작은 판
  const gx = gm.getContext('2d', { willReadFrequently: true }), px2 = pm.getContext('2d', { willReadFrequently: true }), cmv = document.createElement('canvas'); cmv.width = cmv.height = G; const cx2 = cmv.getContext('2d', { willReadFrequently: true });
  let mvN = 0; const trail = []; let ink = null, inkN = 0, cells = [], comp = null, compN = [], reg = null, regN = [], regNames = [], smp = [], fit = { s: 1, x: 0, y: 0 };
  const drawGlyph = (c, size, color) => { const x = c.getContext('2d'); x.clearRect(0, 0, size, size); x.fillStyle = color; x.font = `${size * 0.95}px Jua, system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(ch, size * 0.495, size * 0.79); };
  function regions() { // 글자의 각 칸을 가장 가까운 자음·모음·받침 조각에 배정(구역별로 따로 채점)
    reg = null; regN = []; let ps = null; try { ps = typeof syllPieces === 'function' ? syllPieces(ch) : null; } catch (e) { ps = null; }
    if (!ps || ps.length < 2) return;
    const strokes = [], gname = []; for (const p of ps) for (const st of p.strokes) { strokes.push(st); gname.push(p.role[0]); } // 획 하나하나가 구역
    const names = gname, segs = strokes.map((st) => { const a = []; for (let i = 1; i < st.length; i++) a.push([st[i - 1][0], st[i - 1][1], st[i][0], st[i][1]]); if (st.length === 1) a.push([st[0][0], st[0][1], st[0][0], st[0][1]]); return a; });
    const dist = (px, py, [x0, y0, x1, y1]) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l)) : 0; return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t)); };
    regNames = names; smp = strokes.map((st) => { const pts = []; for (let i = 1; i < st.length; i++) { const [x0, y0] = st[i - 1], [x1, y1] = st[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3)); for (let t = 0; t < n; t++) pts.push([x0 + (x1 - x0) * t / n, y0 + (y1 - y0) * t / n]); } pts.push(st[st.length - 1]); return pts; });
    reg = new Int8Array(G * G).fill(-1); regN = names.map(() => 0);
    for (let i = 0; i < G * G; i++) { if (!ink[i]) continue; const x = i % G + 0.5, y = ((i / G) | 0) + 0.5; let best = 0, bd = 1e9; segs.forEach((sg, k) => { let m = 1e9; for (const q of sg) { const d = dist(x, y, q); if (d < m) m = d; } if (m < bd) { bd = m; best = k; } }); reg[i] = best; regN[best]++; }
  }
  function build() {
    drawGlyph(gm, G, '#000'); const d = gx.getImageData(0, 0, G, G).data; ink = new Uint8Array(G * G); inkN = 0; cells = [];
    for (let i = 0; i < G * G; i++) if (d[i * 4 + 3] > 110) { ink[i] = 1; inkN++; }
    regions();
    comp = new Int16Array(G * G).fill(-1); compN = []; // 떨어져 있는 덩어리(자음·모음 등)를 따로 센다
    for (let i = 0; i < G * G; i++) { if (!ink[i] || comp[i] >= 0) continue; const id = compN.length, st = [i]; comp[i] = id; let n = 0; while (st.length) { const c = st.pop(); n++; const x = c % G, y = (c / G) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= G || Y >= G) continue; const j = Y * G + X; if (ink[j] && comp[j] < 0) { comp[j] = id; st.push(j); } } } compN.push(n); }
    for (let cy = 0; cy < 10; cy++) for (let cx = 0; cx < 10; cx++) { let n = 0; for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) n += ink[(cy * 10 + y) * G + cx * 10 + x]; if (n >= 10) cells.push([cx, cy, n]); }
    drawGlyph(gl, gl.width, '#000'); px2.clearRect(0, 0, G, G); cx2.clearRect(0, 0, G, G); pl.getContext('2d').clearRect(0, 0, pl.width, pl.height);
  }
  const size = () => { const r = cv.getBoundingClientRect(); dpr = window.devicePixelRatio || 1; W = Math.round(r.width); cv.width = W * dpr; cv.height = W * dpr; gl.width = gl.height = pl.width = pl.height = tmp.width = tmp.height = cv.width; build(); };
  const toBox = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]; };
  const BR = 15; // 붓 굵기(칸의 %): 글자 획 굵기와 비슷해서 획 가운데를 따라 쓰면 그 획이 채워짐
  function stroke(a, b) {
    cx2.strokeStyle = '#000'; cx2.lineCap = 'round'; cx2.lineWidth = 12 * G / 100; cx2.beginPath(); cx2.moveTo(a[0] * G / 100, a[1] * G / 100); cx2.lineTo(b[0] * G / 100 + 0.01, b[1] * G / 100); cx2.stroke(); // 채점용 붓(반경 6)
    const k = pl.width / 100, x = pl.getContext('2d'); x.strokeStyle = '#000'; x.lineCap = 'round'; x.lineWidth = BR * k; x.beginPath(); x.moveTo(a[0] * k, a[1] * k); x.lineTo(b[0] * k + 0.01, b[1] * k); x.stroke();
    px2.strokeStyle = '#000'; px2.lineCap = 'round'; px2.lineWidth = BR * G / 100; px2.beginPath(); px2.moveTo(a[0] * G / 100, a[1] * G / 100); px2.lineTo(b[0] * G / 100 + 0.01, b[1] * G / 100); px2.stroke();
  }
  function coverage() {
    const d = px2.getImageData(0, 0, G, G).data; let c = 0; for (let i = 0; i < G * G; i++) if (ink[i] && d[i * 4 + 3] > 100) c++;
    const R = reg || comp, N = reg ? regN : compN;
    let bad = 0, agg = {};
    if (reg && smp.length) { // 획마다 중심선을 따라 지나갔는지(중심선에서 9 이내를 지난 점의 비율)
      const cd = cx2.getImageData(0, 0, G, G).data, near = (px, py) => { const x = Math.min(G - 1, Math.max(0, Math.round(px))), y = Math.min(G - 1, Math.max(0, Math.round(py))); return cd[(y * G + x) * 4 + 3] > 100; };
      const hk = new Array(regN.length).fill(0), gN = {}, gH = {}; for (let i = 0; i < G * G; i++) if (ink[i]) { const g = regNames[reg[i]]; gN[g] = (gN[g] || 0) + 1; if (cd[i * 4 + 3] > 100) { hk[reg[i]]++; gH[g] = (gH[g] || 0) + 1; } }
      for (const g in gN) { const p = (gH[g] || 0) / gN[g], o = agg[g] = { g, ok: p >= 0.75, p }; if (!o.ok) bad++; } // 자음·모음·받침: 각각 글자 모양의 75% 이상 덮어야 함
      regN.forEach((n, k) => { if (n < 25) return; const p = hk[k] / n; (cv.__dbg = cv.__dbg || {})[k] = +p.toFixed(2); const o = agg[regNames[k]]; if (p < 0.5) { if (o.ok) bad++; o.ok = false; } if (p < o.p) o.p = Math.min(o.p, p + 0.0); }); // 획 하나라도 반 아래면 불합격
      if (onState) onState(['C', 'V', 'F'].filter((g) => agg[g]).map((g) => agg[g]));
    } else { const hit = new Array(N.length).fill(0); for (let i = 0; i < G * G; i++) if (ink[i] && d[i * 4 + 3] > 100) hit[R[i]]++; N.forEach((n, k) => { if (n >= 25 && hit[k] < n * 0.68) bad++; }); }
    return { cov: inkN ? c / inkN : 0, bad };
  }
  function check(final) { const r = coverage(); cv.dataset.cov = r.cov.toFixed(2); if (!done && r.cov >= 0.77 && r.bad === 0) { done = true; cv.dataset.done = '1'; burstAt(cv, 18, 120); onDone(); return r; } if (final && r.cov - lastCov > 0.04) { sfx.pop(); } if (final) lastCov = r.cov; return r; }
  function frame(now) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    const t = tmp.getContext('2d'); // 안내 글자(연하게)
    t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, tmp.width, tmp.height); t.drawImage(gl, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = done ? '#2EC4B6' : '#DCD6FF'; t.fillRect(0, 0, tmp.width, tmp.height);
    ctx.drawImage(tmp, 0, 0);
    if (!done) { // 칠한 부분(글자 안쪽만) 청록색
      t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, tmp.width, tmp.height); t.drawImage(pl, 0, 0); t.globalCompositeOperation = 'destination-in'; t.drawImage(gl, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = '#2EC4B6'; t.fillRect(0, 0, tmp.width, tmp.height);
      ctx.drawImage(tmp, 0, 0);
      if (now - idle > 6000 && !drawing) { ctx.globalAlpha = 0.25 + 0.2 * Math.sin(now / 250); ctx.drawImage(gl, 0, 0); ctx.globalAlpha = 1; } // 한참 가만히 있으면 글자가 깜빡여 알려줌
    }
    for (let i = trail.length - 1; i >= 0; i--) { // 손가락이 지나간 자리에 펜 자국(글자를 다 쓸 때까지 남음)
      const tr = trail[i]; if (done) { trail.length = 0; break; } // 쓴 자국은 글자를 다 쓸 때까지 계속 남김
      ctx.save(); ctx.globalAlpha = 0.85; ctx.strokeStyle = '#6C5CE7'; ctx.lineWidth = 3.2 * dpr * Math.max(1, W / 300); ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); tr.pts.forEach((q, j) => (j ? ctx.lineTo(q[0] * cv.width / 100, q[1] * cv.width / 100) : ctx.moveTo(q[0] * cv.width / 100, q[1] * cv.width / 100))); ctx.stroke(); ctx.restore();
    }
    raf = requestAnimationFrame(frame);
  }
  function down(e) { if (done) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); drawing = true; idle = performance.now(); last = toBox(e); stroke(last, last); trail.push({ pts: [last], t: 0 }); }
  function mv(e) { if (!drawing || done) return; e.preventDefault(); const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const ev of (evs.length ? evs : [e])) { const b = toBox(ev); stroke(last, b); last = b; if (trail.length) trail[trail.length - 1].pts.push(b); } idle = performance.now(); if ((++mvN) % 6 === 0) coverage(); }
  function up() { if (!drawing) return; drawing = false; idle = performance.now(); if (trail.length) trail[trail.length - 1].t = performance.now(); check(true); }
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.__ink = () => ink; cv.__reg = () => reg; cv.__grp = () => regNames; // 시험용
  size(); const ro = new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (Math.round(r.width) !== W) size(); }); ro.observe(cv); raf = requestAnimationFrame(frame);
  if (document.fonts && document.fonts.load) document.fonts.load('100px Jua', ch).then(() => { build(); });
  return { destroy() { cancelAnimationFrame(raf); ro.disconnect(); } };
}

/* ---------- 단어 따라 쓰기: 자음·모음 획을 글자 모양에 맞게 배치해서 한 글자씩 써요 ---------- */
let W = null;
let wfilter = 0;
function wlist() {
  const list = WORDS.map((w, i) => [w, i]).filter(([w]) => /^[가-힣]+$/.test(w[0]) && (wfilter === 0 || w[2] === wfilter));
  shell(topbar(backBtn('words'), '단어 쓰기') + `<div class="seg">${[['전체', 0], ['쉬운', 1], ['받침', 2]].map(([l, k]) => `<button class="${wfilter === k ? 'on' : ''}" data-act="wf" data-k="${k}">${l}</button>`).join('')}</div><main class="wgrid">${list.map(([w, i]) => `<button class="wcard ${S.wrote[w[0]] ? 'done' : ''}" data-act="wword" data-i="${i}"><span class="em">${w[1]}</span><b>${esc(w[0])}</b>${S.wrote[w[0]] ? `<i class="done">${ic('check', 16)}</i>` : ''}</button>`).join('')}</main>`);
}
function wwrite() {
  if (!W) return go('wlist', null, false);
  const word = W.w[0], ch = word[W.i];
  shell(topbar(backBtn('wlist'), '단어 쓰기') + `<main class="letter wword">
    <button class="wpic" data-act="say" data-t="${esc(word)}"><span class="em">${W.w[1]}</span>${ic('speaker', 22)}</button>
    <div class="syl-row">${[...word].map((c, k) => `<span class="sy ${k < W.i ? 'ok' : k === W.i ? 'cur' : ''}">${k < W.i ? c : k === W.i ? '' : '·'}</span>`).join('')}</div>
    <div class="stage"><canvas id="cv" aria-label="글자 따라 쓰기 칸"></canvas></div><div class="parts" id="parts"></div><small class="ver">${APP_VERSION}</small></main>`, false);
  stopTracer(); const cv = document.getElementById('cv');
  const NAME = { C: '자음', V: '모음', F: '받침' };
  const showParts = (st) => { const el = document.getElementById('parts'); if (el) el.innerHTML = st.map((x) => `<span class="${x.ok ? 'ok' : ''}">${NAME[x.g] || x.g} ${x.ok ? '✓' : Math.round(x.p * 100) + '%'}</span>`).join(''); };
  tracer = makePainter(cv, ch, () => {
    burstAt(cv, 14, 110); flash(cv.parentElement, 'glowc'); W.i++;
    if (W.i < word.length) { sfx.pop(); setTimeout(wwrite, 700); return; }
    S.wrote[word] = 1; save(); addStars(2); celebrate(); setTimeout(() => speak(word), 1900);
    setTimeout(() => { stopTracer(); view = 'wlist'; W = null; render(); }, 3300);
  }, showParts);
  setTimeout(() => speak(ch), 250);
}

/* ---------- 별·칭찬 ---------- */
function addStars(n) {
  const before = unlockedFriends().length; S.stars += n; save();
  const after = unlockedFriends();
  const el = document.querySelector('.stars b'); if (el) el.textContent = S.stars;
  sfx.star(); const sb = document.querySelector('.stars'); if (sb) { flash(sb, 'jump'); burstAt(sb, 8, 50); }
  if (after.length > before) { const f = after[after.length - 1]; setTimeout(() => newFriend(f), 900); }
}
const COLS = ['#6C5CE7', '#FF7A8A', '#FFC247', '#35D0BA', '#4AA3FF', '#FF8AD8'];
const SHAPES = ['star', 'dot', 'bar', 'ring'];
function burst(x, y, n = 14, spread = 110) {
  for (let k = 0; k < n; k++) {
    const e = document.createElement('i'), a = (k / n) * Math.PI * 2 + Math.random() * 0.5, d = spread * (0.6 + Math.random() * 0.7);
    e.className = 'pt ' + SHAPES[k % 4]; e.style.cssText = `left:${x}px;top:${y}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px;--c:${COLS[k % 6]};--r:${Math.floor(Math.random() * 360)}deg`;
    document.body.appendChild(e); setTimeout(() => e.remove(), 900);
  }
}
function burstAt(el, n, spread) { if (!el) return burst(innerWidth / 2, innerHeight / 2, n, spread); const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, n, spread); }
function flash(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 700); }
// 글자 없이 이펙트로만 칭찬: 캐릭터가 튀어오르고, 반짝이와 색종이가 터지고, 신나는 소리가 나요
function celebrate() {
  const f = curFriend(); const o = document.createElement('div'); o.className = 'cele';
  o.innerHTML = `<div class="rings"><b></b><b></b><b></b></div><div class="hero-pop">${mascot(f.id, 190, 'cheer')}</div><div class="bigstars">${[0, 1, 2].map((n) => `<span class="on" style="animation-delay:${0.15 + n * 0.15}s">${ic('star', 56)}</span>`).join('')}</div>` + Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--d:${(i % 6) * 0.1}s;--c:${COLS[i % 6]};--r:${(i * 53) % 360}deg"></i>`).join('');
  document.body.appendChild(o); sfx.cheer(f.id); setTimeout(() => speak(pick(['잘했어요', '멋져요', '최고예요', '대단해요']), f.id), 1900); setTimeout(() => o.remove(), 3400);
}
function newFriend(f) {
  const o = document.createElement('div'); o.className = 'cele new'; o.innerHTML = `<div class="rings"><b></b><b></b><b></b></div><div class="ribbon">NEW</div><div class="hero-pop">${mascot(f.id, 200, 'cheer')}</div>` + Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 41) % 100}%;--d:${(i % 6) * 0.1}s;--c:${COLS[i % 6]};--r:${(i * 53) % 360}deg"></i>`).join('');
  o.onclick = () => o.remove(); document.body.appendChild(o); sfx.cheer(f.id); setTimeout(() => speak(f.name, f.id), 3000); setTimeout(() => o.remove(), 4200);
}

/* ---------- 글자 만들기 ---------- */
let sy = { c: 'ㄱ', v: 'ㅏ', f: '' };
const finals = () => CONS.map((x) => x.c).filter((c) => FIN.indexOf(c) > 0);
function syll() {
  const cs = CONS.map((x) => x.c), vs = VOWS.map((x) => x.c), ch = compose(sy.c, sy.v, sy.f), fs = finals();
  if (sy.f && !fs.includes(sy.f)) sy.f = '';
  const nm = (c) => (() => { const x = CONS.find((y) => y.c === c) || {}; return x.say || x.name || c; })();
  shell(topbar(null, '글자 만들기') + `<main class="syll">
    <div class="eq"><button class="slot s1" data-act="say" data-slow="1" data-t="${esc(nm(sy.c))}" aria-label="자음 소리">${sy.c}</button><span class="op">+</span><button class="slot s2" data-act="say" data-slow="1" data-t="${esc((VOWS.find((x) => x.c === sy.v) || {}).say || sy.v)}" aria-label="모음 소리">${sy.v}</button><span class="op">+</span>${sy.f ? `<button class="slot s3" data-act="say" data-slow="1" data-t="${esc(nm(sy.f))}" aria-label="받침 소리">${sy.f}</button>` : '<span class="slot s3 empty" aria-label="받침 없음">받침</span>'}<span class="op">=</span><button class="slot res" id="res" data-act="say" data-t="${ch}">${ch}</button></div>
    <div class="panel"><div class="row-label">자음</div><div class="chips">${cs.map((c) => `<button class="chip ${c === sy.c ? 'on' : ''}" data-act="pc" data-c="${c}">${c}</button>`).join('')}</div>
    <div class="row-label">모음</div><div class="chips">${vs.map((v) => `<button class="chip v ${v === sy.v ? 'on' : ''}" data-act="pv" data-c="${v}">${v}</button>`).join('')}</div>
    <div class="row-label">받침 (밑에 들어가는 자음)</div><div class="chips"><button class="chip f ${!sy.f ? 'on' : ''}" data-act="pf" data-c="">없음</button>${fs.map((c) => `<button class="chip f ${c === sy.f ? 'on' : ''}" data-act="pf" data-c="${c}">${c}</button>`).join('')}</div></div>
    <div class="panel"><div class="row-label">${sy.c}${sy.v}${sy.f ? '' : ' + 받침'} 글자들</div><div class="chips">${sy.f ? vs.map((v) => `<button class="chip g" data-act="say" data-t="${compose(sy.c, v, sy.f)}">${compose(sy.c, v, sy.f)}</button>`).join('') : ['', ...fs].map((f) => `<button class="chip g" data-act="say" data-t="${compose(sy.c, sy.v, f)}">${compose(sy.c, sy.v, f)}</button>`).join('')}</div></div>
  </main>`);
}
function popResult() { const r = document.getElementById('res'); if (r) { r.classList.remove('pop'); void r.offsetWidth; r.classList.add('pop'); } speak(compose(sy.c, sy.v, sy.f)); sfx.pop(); }


/* ---------- 소리 점검: 글자를 차례로 읽어 주고, 이상한 소리가 나면 표시해 목록으로 모아요 ---------- */
let AU = null;
function auditList() {
  const L = [];
  CONS.forEach((c) => L.push([c.c, c.say || c.name])); VOWS.forEach((v) => L.push([v.c, v.say]));
  for (const c of CHO) for (const v of JUNG) { const ch = compose(c, v, ''); L.push([ch, ch]); }
  return L;
}
function audit() {
  if (!AU) AU = { list: auditList(), i: 0, bad: [], run: false, tm: 0 };
  const it = AU.list[AU.i], bad = AU.bad.includes(it[0]);
  shell(topbar(backBtn('parent'), '소리 점검') + `<main class="audit">
    <div class="au-big ${bad ? 'bad' : ''}">${esc(it[0])}</div><div class="au-sub">${AU.i + 1} / ${AU.list.length} · 읽는 말: ${esc(it[1])}</div>
    <div class="row"><button class="btn ghost" data-act="au-prev">이전</button><button class="btn" data-act="au-play">${AU.run ? '멈춤' : '자동으로 듣기'}</button><button class="btn ghost" data-act="au-next">다음</button></div>
    <div class="row"><button class="btn ghost" data-act="au-hear">다시 듣기</button><button class="btn danger" data-act="au-bad">${bad ? '표시 취소' : '이상해요(바람 소리)'}</button></div>
    <div class="au-list"><b>이상하다고 표시한 글자 ${AU.bad.length}개</b><p>${AU.bad.map(esc).join(' ') || '아직 없어요'}</p><button class="btn ghost" data-act="au-copy">목록 복사</button></div>
    <p class="sub">자동으로 듣기를 누르면 2초마다 다음 글자를 읽어 줘요. 바람 빠지는 소리나 이상한 소리가 나면 "이상해요"를 눌러 주세요.</p></main>`);
}
function auditTick() { if (!AU || !AU.run || view !== 'audit') { if (AU) AU.run = false; return; } speak(AU.list[AU.i][1]); AU.tm = setTimeout(() => { if (!AU || !AU.run || view !== 'audit') return; AU.i = (AU.i + 1) % AU.list.length; audit(); auditTick(); }, 2100); }

/* ---------- 단어 놀이 ---------- */
let G = null;
function words() {
  shell(topbar(null, '단어 놀이') + `<main class="lvl">
    <button class="lv l1" data-act="game" data-tier="1"><span class="em">🐰🍎</span><div><b>쉬운 단어</b><small>받침 없는 글자</small></div>${ic('next', 24)}</button>
    <button class="lv l3" data-act="go" data-v="wlist"><span class="em">✏️🐰</span><div><b>단어 따라 쓰기</b><small>글자를 하나씩 써 봐요</small></div>${ic('next', 24)}</button>
    <button class="lv l2" data-act="game" data-tier="2"><span class="em">🏠⭐</span><div><b>조금 더 어려운 단어</b><small>받침이 있는 글자</small></div>${ic('next', 24)}</button></main>`);
}
function startGame(tier) {
  const pool = WORDS.filter((w) => w[2] <= tier); const qs = shuffle(pool).slice(0, 8);
  G = { tier, qs, i: 0, ok: 0, locked: false }; go('game', null, false);
}
function game() {
  if (!G) return go('words', null, false);
  if (G.i >= G.qs.length) {
    const st = G.ok >= 6 ? 3 : G.ok >= 4 ? 2 : 1; if (G.ok) addStars(st);
    shell(topbar(backBtn('words'), '단어 놀이') + `<main class="result">${mascot(curFriend().id, 160, 'cheer')}<div class="score"><b>${G.ok}</b><span>/ ${G.qs.length}</span></div><div class="bigstars">${[1, 2, 3].map((n) => `<span class="${n <= st ? 'on' : ''}">${ic('star', 48)}</span>`).join('')}</div><div class="row"><button class="btn ghost" data-act="back" data-to="words">그만하기</button><button class="btn" data-act="game" data-tier="${G.tier}">한 번 더</button></div></main>`, false);
    sfx.cheer(); setTimeout(() => burstAt(document.querySelector('.result .mascot'), 20, 140), 200); G = null; return;
  }
  const q = G.qs[G.i], pool = WORDS.filter((w) => w[0] !== q[0] && w[2] <= G.tier);
  const same = shuffle(pool.filter((w) => w[0].length === q[0].length)); const others = shuffle(pool);
  const wrong = [...same, ...others].filter((w, k, a) => a.findIndex((x) => x[0] === w[0]) === k).slice(0, 2);
  const choices = shuffle([q, ...wrong]);
  shell(topbar(backBtn('words'), `${G.i + 1} / ${G.qs.length}`) + `<div class="gprog"><i style="width:${(G.i / G.qs.length) * 100}%"></i></div><main class="game">
    <button class="pic" data-act="say" data-t="${esc(q[0])}" aria-label="그림 누르면 소리가 나요"><span>${q[1]}</span><i>${ic('speaker', 22)}</i></button>
    <p class="hint">무슨 단어일까요?</p>
    <div class="choices">${choices.map((c, k) => `<button class="choice k${k}" data-act="pickw" data-w="${esc(c[0])}">${esc(c[0])}</button>`).join('')}</div></main>`, false);
  setTimeout(() => speak(q[0]), 300);
}
function pickWord(btn) {
  if (!G || G.locked) return; const q = G.qs[G.i];
  if (btn.dataset.w === q[0]) {
    G.locked = true; G.ok++; btn.classList.add('right'); sfx.ok(); S.wordsOk++; save();
    burstAt(btn, 18, 120); flash(document.querySelector('.pic'), 'jump'); document.body.classList.add('glow'); setTimeout(() => document.body.classList.remove('glow'), 700);
    setTimeout(() => speak(q[0]), 1100);
    setTimeout(() => { G.i++; G.locked = false; game(); }, 2800);
  } else { btn.classList.add('wrong'); sfx.no(); flash(document.querySelector('.pic'), 'oops'); document.body.classList.add('miss'); setTimeout(() => { document.body.classList.remove('miss'); btn.classList.remove('wrong'); }, 600); }
}

/* ---------- 내 친구들 ---------- */
const FCOL = ['#FFE3E8', '#FFE9C7', '#FFF6BF', '#E3F6FF', '#DDF7EF', '#EAE6FF', '#FFE0CF', '#DFF5C8'];
function friends() {
  const next = FRIENDS.find((f) => S.stars < f.need);
  shell(topbar(null, '내 친구들') + `<main class="friends">${FRIENDS.map((f, k) => { const on = S.stars >= f.need; return `<button class="fr ${on ? '' : 'lock'}" style="--bg:${(f.bg || FCOL[k % 8])}" data-act="${on ? 'buddy' : 'none'}" data-id="${esc(f.id)}"><div class="av">${mascot(f.id, 96, 'happy')}${on ? '' : `<i>${ic('lock', 22)}</i>`}</div><b>${on ? esc(f.name) : '?'}</b>${on ? (curFriend().id === f.id ? `<em class="tag">${ic('check', 14)} 짝꿍</em>` : '<em class="tag off">누르면 짝꿍</em>') : `<small>${ic('star', 14)} ${f.need}</small>`}</button>`; }).join('')}</main>
    <p class="hint center">${next ? `별 ${next.need - S.stars}개를 더 모으면 새 친구를 만나요!` : '모든 친구를 만났어요!'}</p>`);
}

/* ---------- 부모님 메뉴 ---------- */
function gate() {
  return new Promise((done) => {
    const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4);
    const ov = document.createElement('div'); ov.className = 'gate';
    ov.innerHTML = `<div class="gate-box" role="dialog" aria-modal="true" aria-label="부모 확인"><b>부모님 확인</b><p>어른이 풀어 주세요</p><div class="q">${a} × ${b} = ?</div><input id="gi" type="text" inputmode="numeric" autocomplete="off" aria-label="정답"><div class="row"><button class="btn ghost" id="gn">취소</button><button class="btn" id="go">확인</button></div></div>`;
    document.body.appendChild(ov); const inp = ov.querySelector('#gi'); inp.focus();
    const end = (r) => { ov.remove(); done(r); };
    ov.querySelector('#gn').onclick = () => end(false);
    ov.querySelector('#go').onclick = () => { if (+inp.value.trim() === a * b) end(true); else inp.value = ''; };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ov.querySelector('#go').click(); });
  });
}
function parent() {
  shell(topbar(backBtn(), '부모님 메뉴') + `<main class="parent">
    <section class="card"><div class="set"><label for="snd">소리 켜기</label><input id="snd" type="checkbox" ${S.sound ? 'checked' : ''}></div>
      <div class="set"><label for="voice">목소리</label><select id="voice">${VM ? VM.voices.map((v, i) => `<option value="${i ? 'g:' + v.id : ''}" ${(S.voice === 'g:' + v.id || (!i && !S.voice)) ? 'selected' : ''}>${v.name} (${v.g === 'F' ? '여' : '남'}${i ? '' : ', 추천'})</option>`).join('') : '<option value="">자동(추천)</option>'}${(window.speechSynthesis ? speechSynthesis.getVoices() : []).filter((v) => /^ko/i.test(v.lang)).map((v) => `<option value="${esc(v.name)}" ${S.voice === v.name ? 'selected' : ''}>기기: ${esc(v.name.replace(/^Microsoft |^Google /, ''))}${v.localService ? '' : ' ☁'}</option>`).join('')}</select></div>
      <div class="set"><label for="rate">말하는 속도</label><input id="rate" type="range" min="0.5" max="1.1" step="0.05" value="${S.rate}"></div>
      <button class="btn ghost" data-act="say" data-t="가나다라마바사">소리 들어 보기</button>
      <button class="btn ghost" data-act="audit">글자 소리 점검</button></section>
    <section class="card"><b>학습 기록</b><p>별 ${S.stars}개 · 따라 쓴 글자 ${Object.keys(S.traced).length}개 · 맞힌 단어 ${S.wordsOk}개</p><button class="btn danger" data-act="reset">기록 지우기</button></section>
    <section class="card about"><b>개인정보</b><p>이 앱은 이름, 위치, 사진 등을 수집하지 않아요. 기록은 이 기기 안에만 저장되고 광고나 추적이 없어요.</p><p class="sub">한글 친구 ${APP_VERSION} · 캐릭터와 글자 모양은 직접 만들었어요. 소리는 미리 녹음한 목소리를 쓰고, 녹음에 없는 말이나 기기 목소리를 고르면 기기의 한국어 음성을 사용해요.</p></section></main>`, false);
}

/* ---------- 이벤트 ---------- */
// 누르는 순간(손가락이 닿자마자) 소리를 시작: click 은 손가락을 뗄 때 와서 늦어요
$app.addEventListener('pointerdown', (e) => {
  const t = e.target.closest('[data-act]'); if (!t || t.disabled) return; const a = t.dataset.act;
  if (a === 'say') { speak(t.dataset.t, null, !!t.dataset.slow); sfx.pop(); return; }
  if (view === 'syll' && (a === 'pc' || a === 'pv' || a === 'pf')) { const c = t.dataset.c; speak(compose(a === 'pc' ? c : sy.c, a === 'pv' ? c : sy.v, a === 'pf' ? c : sy.f)); }
});
$app.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-act]'); if (!t) return; const a = t.dataset.act;
  if (a === 'back') { const to = t.dataset.to || 'home'; stopTracer(); if (to.startsWith('picker')) { param = to.endsWith('vow') ? 'vow' : 'cons'; view = 'picker'; return render(); } view = to; if (to === 'home') param = null; return render(); }
  if (a === 'nav') { sfx.pop(); stopTracer(); if (t.dataset.v === view) return; return go(t.dataset.v); }
  if (a === 'ptab') { pickTab = t.dataset.k; sfx.pop(); return picker(); }
  if (a === 'resume') { sfx.pop(); letterTab = 'write'; return go('letter', { k: t.dataset.k, i: +t.dataset.i }); }
  if (a === 'go') { sfx.pop(); return go(t.dataset.v); }
  if (a === 'picker') { sfx.pop(); return go('picker', t.dataset.k); }
  if (a === 'letter') { sfx.pop(); letterTab = 'see'; return go('letter', { k: t.dataset.k, i: +t.dataset.i }); }
  if (a === 'tab') { letterTab = t.dataset.t; return letter(); }
  if (a === 'step') { param = { k: param.k, i: param.i + +t.dataset.d }; return letter(); }
  if (a === 'replay') { const s = document.getElementById('stage'); const { k, i } = param; s.innerHTML = seeHtml((k === 'cons' ? CONS : VOWS)[i]); return; }
  if (a === 'buddy') { S.buddy = t.dataset.id; save(); sfx.pick(t.dataset.id); const nm = (FRIENDS.find((f) => f.id === t.dataset.id) || {}).name; setTimeout(() => speak(nm, t.dataset.id), 800); friends(); const nt = document.querySelector('.fr:not(.lock) svg.mascot'); const el = [...document.querySelectorAll('.fr')].find((x) => x.dataset.id === t.dataset.id); if (el) { flash(el.querySelector('svg.mascot'), 'jump'); burstAt(el, 12, 90); } return; }
  if (a === 'wf') { wfilter = +t.dataset.k; sfx.pop(); return wlist(); }
  if (a === 'wword') { sfx.pop(); W = { w: WORDS[+t.dataset.i], i: 0 }; return go('wwrite'); }
  if (a === 'audit') return go('audit');
  if (a === 'au-play') { AU.run = !AU.run; clearTimeout(AU.tm); audit(); if (AU.run) auditTick(); return; }
  if (a === 'au-next' || a === 'au-prev') { clearTimeout(AU.tm); AU.i = (AU.i + (a === 'au-next' ? 1 : AU.list.length - 1)) % AU.list.length; audit(); speak(AU.list[AU.i][1]); if (AU.run) auditTick(); return; }
  if (a === 'au-hear') { speak(AU.list[AU.i][1]); return; }
  if (a === 'au-bad') { const k = AU.list[AU.i][0], j = AU.bad.indexOf(k); if (j >= 0) AU.bad.splice(j, 1); else AU.bad.push(k); audit(); return; }
  if (a === 'au-copy') { try { await navigator.clipboard.writeText(AU.bad.join(',')); t.textContent = '복사했어요!'; } catch (e) { t.textContent = '복사 안 됨 — 글자를 직접 알려 주세요'; } return; }
  if (a === 'say' && t.id === 'res') { flash(t, 'pop'); burstAt(t, 10, 80); }
  if (a === 'say') { if (performance.now() - lastSay.at > 700) { speak(t.dataset.t, null, !!t.dataset.slow); sfx.pop(); } /* 이미 누르는 순간 소리가 났으면 다시 내지 않음 */ const m = t.querySelector('svg.mascot') || t.closest('.fr')?.querySelector('svg.mascot'); if (m) flash(m, 'jump'); return; }
  if (a === 'pc') { sy.c = t.dataset.c; syll(); return popResult(); }
  if (a === 'pf') { sy.f = t.dataset.c; syll(); return popResult(); }
  if (a === 'pv') { sy.v = t.dataset.c; syll(); return popResult(); }
  if (a === 'game') return startGame(+t.dataset.tier);
  if (a === 'pickw') return pickWord(t);
  if (a === 'parent') { if (await gate()) go('parent'); return; }
  if (a === 'reset') { if (confirm('별과 기록이 모두 지워져요. 계속할까요?')) { S = defaults(); save(); toast('지웠어요'); go('home', null, false); } return; }
});
$app.addEventListener('change', (e) => { if (e.target.id === 'snd') { S.sound = e.target.checked; save(); } if (e.target.id === 'rate') { S.rate = +e.target.value; save(); } if (e.target.id === 'voice') { S.voice = e.target.value; save(); pickVoice(); speak('안녕! 나는 한글 친구야', null, false); } });
function toast(m) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 1600); }

/* ---------- 내용 업데이트(앱 업데이트 없이 글자·단어·친구를 바꿈) ---------- */
// 내용은 hangulapp-data 저장소의 content.json 에서 받아옵니다. 못 받으면 마지막으로 저장한 것, 그것도 없으면 앱에 들어 있는 기본(data.js)을 씁니다.
const CONTENT_URL = CFG.contentUrl || 'https://ih0206lee-bit.github.io/hangulapp-data/content.json';
const CKEY = 'hangulapp.content';
const okPt = (p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && n >= 0 && n <= 100);
const okStrokes = (s) => Array.isArray(s) && s.length > 0 && s.length <= 8 && s.every((st) => Array.isArray(st) && st.length >= 2 && st.length <= 80 && st.every(okPt));
const str = (v, n = 20) => typeof v === 'string' && v.length > 0 && v.length <= n;
const color = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
// 받침 규칙 때문에 글자 그대로 읽으면 어색한 자음 이름은 앱에 들어 있는 발음을 씁니다(원격 내용에 say가 없어도).
const PRON = Object.fromEntries(CONS.filter((c) => c.say).map((c) => [c.c, c.say]));
function cleanContent(c) {
  if (!c || c.schema !== 1) return null;
  const cons = (c.consonants || []).filter((x) => str(x.c, 1) && CHO.includes(x.c) && str(x.name, 6) && str(x.word, 10) && str(x.emoji, 8) && okStrokes(x.strokes) && !jamoIssues(x.strokes).length).map((x) => ({ c: x.c, name: x.name, say: (str(x.say, 6) && x.say) || PRON[x.c], ex: [x.word, x.emoji], strokes: x.strokes }));
  const vows = (c.vowels || []).filter((x) => str(x.c, 1) && JUNG.includes(x.c) && str(x.say, 6) && str(x.word, 10) && str(x.emoji, 8) && okStrokes(x.strokes) && !jamoIssues(x.strokes).length).map((x) => ({ c: x.c, name: x.say, say: x.say, ex: [x.word, x.emoji], strokes: x.strokes }));
  const words = (c.words || []).filter((x) => str(x.w, 10) && str(x.emoji, 8) && (x.tier === 1 || x.tier === 2)).map((x) => [x.w, x.emoji, x.tier]);
  const friends = (c.friends || []).filter((x) => /^[a-z]{2,12}$/.test(x.id || '') && str(x.name, 8) && Number.isFinite(x.need) && x.need >= 0).map((x) => ({ id: x.id, name: x.name, need: x.need, face: color(x.face) ? x.face : null, bg: color(x.bg) ? x.bg : null, voice: x.voice >= 0.5 && x.voice <= 2 ? x.voice : null }));
  if (cons.length < 5 || vows.length < 5 || words.length < 10 || friends.length < 1 || friends[0].need !== 0) return null;
  return { cons, vows, words, friends };
}
function applyContent(c) {
  const d = cleanContent(c); if (!d) return false;
  CONS.splice(0, CONS.length, ...d.cons); VOWS.splice(0, VOWS.length, ...d.vows); WORDS.splice(0, WORDS.length, ...d.words); FRIENDS.splice(0, FRIENDS.length, ...d.friends);
  for (const f of d.friends) { if (f.face) FACE[f.id] = f.face; if (f.voice) VOICE[f.id] = f.voice; }
  if (!CONS.some((x) => x.c === sy.c)) sy.c = CONS[0].c; if (!VOWS.some((x) => x.c === sy.v)) sy.v = VOWS[0].c;
  return true;
}
async function loadContent() {
  try { const cached = JSON.parse(localStorage.getItem(CKEY) || 'null'); if (cached) applyContent(cached); } catch (e) { /* ignore */ }
  try {
    const r = await fetch(CONTENT_URL, { cache: 'no-cache' }); if (!r.ok) return;
    const c = await r.json(), key = JSON.stringify(c);
    let cur = ''; try { cur = localStorage.getItem(CKEY) || ''; } catch (e) { /* ignore */ }
    if (cur === key || !applyContent(c)) return;
    try { localStorage.setItem(CKEY, key); } catch (e) { /* ignore */ }
    if (view === 'home' || view === 'picker' || view === 'syll' || view === 'words' || view === 'friends') render();
  } catch (e) { /* 오프라인이면 기존 내용을 그대로 씁니다 */ }
}

render();
loadContent();
if ('serviceWorker' in navigator && !NATIVE) { navigator.serviceWorker.register('sw.js').catch(() => {}); }
