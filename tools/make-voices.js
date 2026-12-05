'use strict';
// 구글 TTS로 앱에서 쓰는 소리를 미리 녹음해 voices/ 에 저장합니다. 키는 환경 변수 GOOG_API 에서만 읽고 어디에도 저장하지 않습니다.
// 사용: GOOG_API=... node tools/make-voices.js [--recheck]   (이미 만든 파일은 건너뜀, --recheck는 불량 파일도 다시 만듦)
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawnSync } = require('child_process');
const { load, root } = require('./load');
const KEY = process.env.GOOG_API;
if (!KEY) { console.error('GOOG_API 환경 변수가 없습니다.'); process.exit(1); }
const VOICES = [
  { id: 'Leda', name: '하늘', g: 'F', api: 'ko-KR-Chirp3-HD-Leda' },
  { id: 'Aoede', name: '보람', g: 'F', api: 'ko-KR-Chirp3-HD-Aoede' },
  { id: 'Kore', name: '가온', g: 'F', api: 'ko-KR-Chirp3-HD-Kore' },
  { id: 'Zephyr', name: '나래', g: 'F', api: 'ko-KR-Chirp3-HD-Zephyr' },
  { id: 'Puck', name: '도담', g: 'M', api: 'ko-KR-Chirp3-HD-Puck' },
  { id: 'Achird', name: '든든', g: 'M', api: 'ko-KR-Chirp3-HD-Achird' },
];
const a = load();
const T = new Set();
for (const c of a.CONS) { T.add(c.say || c.name); T.add(c.ex[0]); }
for (const v of a.VOWS) { T.add(v.say); T.add(v.ex[0]); }
for (const w of a.WORDS) T.add(w[0]);
for (const f of a.FRIENDS) T.add(f.name);
for (const c of a.CONS) for (const v of a.VOWS) T.add(a.compose(c.c, v.c));
['잘했어요', '멋져요', '최고예요', '대단해요', '가나다라마바사', '안녕! 나는 한글 친구야'].forEach((t) => T.add(t));
const texts = [...T].filter(Boolean).sort();
// 파일 이름은 문구의 해시(영문·숫자). 한글/퍼센트 이름은 GitHub Pages에서 404가 납니다.
const hash = (t) => crypto.createHash('sha1').update(t).digest('hex').slice(0, 12);
const file = (v, t) => path.join(root, 'voices', v.id, hash(t) + '.mp3');
// 무음/바람 소리만 나는 불량 클립을 걸러냅니다 (Chirp3가 가끔 거의 빈 소리를 돌려줌). ffmpeg 필요.
function healthy(buf) {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], { input: buf, maxBuffer: 1 << 26 });
  const x = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, Math.floor(r.stdout.length / 4));
  if (x.length < 16000 * 0.15) return false;
  let pk = 0, ss = 0; for (const v of x) { const a = Math.abs(v); if (a > pk) pk = a; ss += v * v; }
  return pk >= 0.2 && Math.sqrt(ss / x.length) >= 0.02;
}
async function call(v, t) {
  for (let n = 0; n < 6; n++) {
    const r = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', { method: 'POST', headers: { 'X-Goog-Api-Key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: { text: t }, voice: { languageCode: 'ko-KR', name: v.api }, audioConfig: { audioEncoding: 'MP3', sampleRateHertz: 24000 } }) });
    if (r.ok) return Buffer.from((await r.json()).audioContent, 'base64');
    if (r.status === 429 || r.status >= 500) { await new Promise((ok) => setTimeout(ok, 4000 * (n + 1))); continue; }
    throw new Error(`${v.id} "${t}" HTTP ${r.status}`);
  }
  throw new Error(`${v.id} "${t}" 재시도 초과`);
}
async function synth(v, t) {
  for (let n = 0; n < 6; n++) { const b = await call(v, n < 3 ? t : t + (n === 3 ? '.' : n === 4 ? '!' : '요')); if (healthy(b)) return b; }
  throw new Error(`${v.id} "${t}" 불량 소리(재시도 후에도)`);
}
(async () => {
  const jobs = [];
  for (const v of VOICES) { fs.mkdirSync(path.join(root, 'voices', v.id), { recursive: true }); for (const t of texts) if (!fs.existsSync(file(v, t)) || (process.argv.includes('--recheck') && !healthy(fs.readFileSync(file(v, t))))) jobs.push([v, t]); }
  console.log(`문구 ${texts.length}개 × 목소리 ${VOICES.length}개, 새로 만들 것 ${jobs.length}개`);
  let done = 0, fail = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = jobs.shift());) { try { fs.writeFileSync(file(j[0], j[1]), await synth(j[0], j[1])); } catch (e) { fail++; console.error(e.message); } if (++done % 100 === 0) console.log(done); } }));
  fs.writeFileSync(path.join(root, 'voices', 'manifest.json'), JSON.stringify({ voices: VOICES.map(({ id, name, g }) => ({ id, name, g })), texts: Object.fromEntries(texts.map((t) => [t, hash(t)])) }));
  console.log(`끝. 실패 ${fail}개`);
})();
