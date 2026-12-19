// 렌더러: 전투 장면(괴물 위, 용사 아래)을 캔버스에 그린다. 규칙은 모른다. 그림은 theme 에서만 가져온다.
const R = {
  cv: null, ctx: null, cell: 40, cols: 4.6, rows: 3.8, theme: null, game: null,
  tweens: [], floats: [], objs: [], fxs: [], imgs: {}, shakeAmp: 0, shakeUntil: 0,

  init(canvas, theme, game) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.theme = theme; this.game = game;
    this.resize();
    if (!this.running) { this.running = true; window.addEventListener('resize', () => this.resize()); requestAnimationFrame(() => this.loop()); }
  },
  resize() {
    const wrap = this.cv.parentElement, w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    this.cell = Math.max(24, Math.floor(Math.min(w / this.cols, h / this.rows)));
    const dpr = window.devicePixelRatio || 1, W = Math.round(this.cols * this.cell), H = Math.round(this.rows * this.cell);
    this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px';
    this.cv.width = W * dpr; this.cv.height = H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  },
  pick(clientX, clientY) {   // 화면 좌표 → 장면 좌표(칸 단위)
    const r = this.cv.getBoundingClientRect();
    return [(clientX - r.left) / this.cell, (clientY - r.top) / this.cell];
  },

  // ---------- 애니메이션 도구 ----------
  tween(obj, to, ms, ease) {
    return new Promise(res => {
      const from = {}; for (const k in to) from[k] = obj[k] || 0;
      this.tweens.push({ obj, from, to, t0: performance.now(), ms: Math.max(1, ms), ease: ease || (t => t), res });
    });
  },
  wait(ms) { return new Promise(r => setTimeout(r, ms)); },
  float(text, gx, gy, color, big) { this.floats.push({ text, gx, gy, color: color || '#fff', t0: performance.now(), ms: big ? 1200 : 1000, big }); },
  // 타격 연출: 충격 링 / 베기 궤적 / 별 모양 폭발
  ring(gx, gy, color, big) { this.fxs.push({ k: 'ring', gx, gy, color: color || '#fff', t0: performance.now(), ms: big ? 520 : 380, big }); },
  slash(gx, gy, color) { this.fxs.push({ k: 'slash', gx, gy, color: color || '#fff', t0: performance.now(), ms: 260 }); },
  star(gx, gy, color, big) { this.fxs.push({ k: 'star', gx, gy, color: color || '#ffe27a', t0: performance.now(), ms: 360, big }); },
  impact(gx, gy, color, big) { this.ring(gx, gy, color, big); this.star(gx, gy, color, big); },
  burst(sprite, gx, gy, n) {
    for (let i = 0; i < (n || 6); i++) {
      const a = Math.PI * 2 * i / (n || 6) + Math.random(), o = { sprite, gx, gy, ox: 0, oy: 0, alpha: 1, scale: .4 };
      this.objs.push(o);
      this.tween(o, { ox: Math.cos(a) * .9, oy: Math.sin(a) * .9, alpha: 0 }, 650).then(() => this.objs.splice(this.objs.indexOf(o), 1));
    }
  },
  shoot(sprite, from, to, ms) {
    const o = { sprite, gx: from[0], gy: from[1], ox: 0, oy: 0, alpha: 1, scale: .55 };
    this.objs.push(o);
    return this.tween(o, { gx: to[0], gy: to[1] }, ms || 300).then(() => this.objs.splice(this.objs.indexOf(o), 1));
  },
  shake(amp, ms) { this.shakeAmp = amp; this.shakeUntil = performance.now() + ms; },

  // ---------- 그리기 ----------
  img(src) { const k = this.theme.base + src; if (!this.imgs[k]) { const i = new Image(); i.src = k; this.imgs[k] = i; } return this.imgs[k]; },
  sprite(value, px, py, size, alpha, flip) {
    const c = this.ctx; c.save(); c.globalAlpha = alpha == null ? 1 : alpha;
    if (flip) { c.translate(px, 0); c.scale(-1, 1); c.translate(-px, 0); }
    if (value && value.startsWith('img:')) {
      const i = this.img(value.slice(4)); if (i.complete && i.naturalWidth) c.drawImage(i, px - size / 2, py - size / 2, size, size);
    } else {
      c.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      c.fillStyle = '#000'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(value, px, py + size * .06);
    }
    c.restore();
  },
  loop() {
    const now = performance.now();
    this.tweens = this.tweens.filter(tw => {
      const p = Math.min(1, (now - tw.t0) / tw.ms), e = tw.ease(p);
      for (const k in tw.to) tw.obj[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e;
      if (p >= 1) { tw.res(); return false; } return true;
    });
    this.draw(now);
    requestAnimationFrame(() => this.loop());
  },
  text(str, x, y, size, color, align) {
    const c = this.ctx; c.save(); c.font = `bold ${size}px sans-serif`; c.textAlign = align || 'center'; c.textBaseline = 'middle';
    c.lineWidth = size * .28; c.strokeStyle = '#000b'; c.strokeText(str, x, y); c.fillStyle = color || '#fff'; c.fillText(str, x, y); c.restore();
  },
  draw(now) {
    const c = this.ctx, s = this.cell, g = this.game, m = this.theme.map, W = this.cols * s, H = this.rows * s;
    c.clearRect(0, 0, W, H); c.save();
    if (now < this.shakeUntil) c.translate((Math.random() - .5) * this.shakeAmp, (Math.random() - .5) * this.shakeAmp);
    // 배경: 위(괴물 땅) / 아래(용사 땅)
    const mid = H * .46;
    c.fillStyle = m.path; c.fillRect(0, 0, W, mid);
    c.fillStyle = m.grass; c.fillRect(0, mid, W, H - mid);
    c.fillStyle = m.pathEdge; c.fillRect(0, mid - 3, W, 6);
    if (m.deco) for (let i = 0; i < 9; i++) this.sprite(m.deco[i % m.deco.length], ((i * 53) % 100) / 100 * W, (i % 2 ? .9 : .06) * H + (i % 3) * 6, s * .32, .55);
    if (g) {
      const rings = g.phase === 'target' ? g.targets : [];
      for (const e of rings) { c.strokeStyle = `rgba(255,225,70,${.6 + .4 * Math.sin(now / 130)})`; c.lineWidth = 4; c.beginPath(); c.ellipse((e.vx + .5) * s, (e.vy + .5) * s + s * .15, s * .5 * (e.scale || 1), s * .55 * (e.scale || 1), 0, 0, 7); c.stroke(); }
      if (g.selected && g.phase === 'player') { const h = g.selected; c.strokeStyle = '#ffe14d'; c.lineWidth = 3; c.beginPath(); c.ellipse((h.vx + .5) * s, (h.vy + .5) * s + s * .38, s * .4, s * .13 + Math.sin(now / 150) * 2, 0, 0, 7); c.stroke(); }
      for (const e of [...g.enemies, ...g.heroes].sort((a, b) => a.vy - b.vy)) this.drawEnt(e, now);
    }
    for (const o of this.objs) this.sprite(o.sprite, (o.gx + .5 + o.ox) * s, (o.gy + .5 + o.oy) * s, s * o.scale, o.alpha);
    this.fxs = this.fxs.filter(f => {
      const p = (now - f.t0) / f.ms; if (p >= 1) return false;
      const x = (f.gx + .5) * s, y = (f.gy + .5) * s, k = f.big ? 1.5 : 1;
      c.save(); c.globalAlpha = 1 - p; c.strokeStyle = f.color; c.fillStyle = f.color; c.lineCap = 'round';
      if (f.k === 'ring') { c.lineWidth = s * .12 * (1 - p); c.beginPath(); c.arc(x, y, s * (.15 + p * .75) * k, 0, 7); c.stroke(); }
      else if (f.k === 'star') {
        c.lineWidth = s * .09 * (1 - p);
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .3, r0 = s * (.12 + p * .3) * k, r1 = s * (.25 + p * .7) * k;
          c.beginPath(); c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); c.stroke(); }
      } else if (f.k === 'slash') {
        const q = Math.min(1, p * 2.2); c.lineWidth = s * .16 * (1 - p * .6);
        c.beginPath(); c.moveTo(x - s * .5, y - s * .5); c.lineTo(x - s * .5 + s * q, y - s * .5 + s * q); c.stroke();
        c.lineWidth = s * .06; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(x - s * .5, y - s * .5); c.lineTo(x - s * .5 + s * q, y - s * .5 + s * q); c.stroke();
      }
      c.restore(); return true;
    });
    this.floats = this.floats.filter(f => {
      const p = (now - f.t0) / f.ms; if (p >= 1) return false;
      const pop = f.big ? 1 + .5 * Math.max(0, 1 - p * 5) : 1; c.save(); c.globalAlpha = Math.min(1, 2 - p * 2); this.text(f.text, (f.gx + .5) * s, (f.gy + .1 - p * .8) * s, s * (f.big ? .55 : .36) * pop, f.color); c.restore(); return true;
    });
    c.restore();
  },
  drawEnt(e, now) {
    const c = this.ctx, s = this.cell, sc = (e.scale || 1) * (e.pop == null ? 1 : e.pop), g = this.game;
    const bob = Math.sin(now / 420 + e.id) * s * .02;
    const px = (e.vx + .5 + (e.ox || 0)) * s, py = (e.vy + .5 + (e.oy || 0)) * s - bob, base = (e.vy + .5 + (e.oy || 0)) * s;
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(px, base + s * .36 * sc, s * .32 * sc, s * .09 * sc, 0, 0, 7); c.fill();
    const down = e.team === 'h' && e.hp <= 0;
    this.sprite(down ? '💤' : e.sprite, px, py, s * .8 * sc, down ? .45 : (e.alpha == null ? 1 : e.alpha), e.team === 'e');
    if (e.flash > 0) { c.save(); c.globalAlpha = e.flash * .7; c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, s * .38 * sc, 0, 7); c.fill(); c.restore(); }
    if (down) return;
    // 체력 바 + 숫자
    const w = s * .78 * Math.max(sc, 1), x = px - w / 2, y = base + s * .42 * sc + 2;
    c.fillStyle = '#000a'; c.fillRect(x - 1, y - 1, w + 2, s * .17 + 2);
    c.fillStyle = e.team === 'h' ? '#4cd964' : '#ff5a5f'; c.fillRect(x, y, w * Math.max(0, e.hp) / e.maxhp, s * .17);
    this.text(`${Math.max(0, e.hp)}`, px, y + s * .085, s * .15, '#fff');
    // 상태 뱃지 (방어막/도발/화상/빙결/저주)
    const b = []; if (e.shield > 0) b.push('🛡️' + e.shield); if (e.taunt) b.push('📢'); if (e.burn > 0) b.push('🔥' + e.burn);
    if (e.frozen > 0) b.push('❄️'); if (e.curse) b.push('💀');
    if (e.team === 'h') { const w2 = b.length * s * .3; b.forEach((t, i) => this.text(t, px - w2 / 2 + s * .15 + i * s * .3, py - s * .5 * sc - s * .08, s * .17, '#fff')); }
    else b.forEach((t, i) => this.text(t, px, y + s * .3 + i * s * .17, s * .15, '#fff'));
    // 괴물의 다음 행동 예고
    if (e.team === 'e' && g) {
      const it = g.intentOf(e), top = base - s * .55 * sc - s * .12;
      c.fillStyle = '#000b'; c.beginPath(); c.roundRect(px - s * .34, top - s * .17, s * .68, s * .34, s * .12); c.fill();
      this.text(e.frozen > 0 ? '❄️ 정지' : it, px, top, s * .2, '#ffd54a');
    }
  }
};
