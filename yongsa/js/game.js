// 게임 규칙(카드/콤보/괴물 행동). 그림은 모른다(R 에 연출만 요청). 퀴즈/화면은 hooks 로 app.js 에 맡긴다.
const COLS = 4.6, HERO_Y = 2.35, ENEMY_Y = .6, OUT_MSG = '카드를 모두 써 버렸어요… 괴물을 못 이겼어요';
const Game = {
  cfg: null, cards: null, theme: null, hooks: null,
  heroes: [], enemies: [], stage: 0, turn: 1, phase: 'idle', selected: null, pending: null, targets: [], kills: 0, _id: 1,
  // 판 번호: 새 판을 시작하거나 ☰ 처음으로 나가면 바뀐다. 기다리는(await) 중이던 괴물 턴·카드 효과는 번호가 바뀌었으면 멈춘다
  // (나간 뒤에 방어 퀴즈가 설정 화면 위에 뜨거나, 옛 판의 효과가 새 판에 들어가지 않게)
  session: 0,
  stale(s) { return s !== this.session; },
  abort() { this.session++; this.phase = 'over'; this.selected = null; this.pending = null; this.targets = []; },

  shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  living() { return this.heroes.filter(h => h.hp > 0); },
  msg(t) { this.hooks.msg(t); },
  card(id) { return this.cards.cards[id]; },
  intentOf(e) {
    const it = e.pat[e.idx % e.pat.length], b = e.bonus || 0;
    return ({ attack: `⚔️${it.v + b}`, aoe: `☄️${it.v + b}`, shield: `🛡️${it.v}`, summon: '➕소환', curse: '💀저주', rage: '😡분노' })[it.t];
  },

  // ---------- 시작 ----------
  newGame(party) {
    this.heroes = party.map(p => {
      const j = this.cards.jobs[p.job], tj = this.theme.jobs[p.job];
      return { id: this._id++, team: 'h', job: p.job, level: p.level, name: p.name, sprite: tj.sprite, fx: tj.fx, melee: !!j.melee,
        maxhp: j.hp, hp: j.hp, shield: 0, energy: 0, taunt: 0, curse: 0,
        deck: [...j.deck], spent: [], draw: null, hand: [], discard: [], vx: 0, vy: HERO_Y, ox: 0, oy: 0, alpha: 1, scale: 1, flash: 0 };
    });
    this.session++; this.kills = 0; this.startStage(0);
  },
  addEnemy(id, boss, scale) {
    const d = this.cfg.enemies[id], te = this.theme.enemies[id] || { name: id, sprite: '❓' };
    const hp = Math.max(1, Math.round(d.hp * (boss ? scale : 1)));
    const e = { id: this._id++, team: 'e', eid: id, boss, name: te.name, sprite: te.sprite, hp, maxhp: hp, shield: 0, burn: 0, frozen: 0,
      idx: 0, bonus: 0, pat: d.pattern, revive: d.revive || 0, revived: false, vx: 0, vy: ENEMY_Y, ox: 0, oy: 0, alpha: 1, scale: boss ? 1.4 : 1, flash: 0, pop: 0 };
    this.enemies.push(e); R.tween(e, { pop: 1 }, 350, t => 1 - Math.pow(1 - t, 3) * Math.cos(t * 6));
    return e;
  },
  startStage(i) {
    const st = this.cfg.stages[i]; this.stage = i; this.turn = 1; this.enemies = []; this.selected = null; this.pending = null; this.targets = [];
    this.heroes.forEach(h => { h.hp = h.maxhp; h.shield = 0; h.taunt = 0; h.curse = 0; h.energy = 0; if (!h.draw) h.draw = this.shuffle(h.deck); h.hand = h.hand || []; h.discard = []; h.alpha = 1; });
    this.addEnemy(st.boss, true, this.heroes.length / 3); st.minions.forEach(id => this.addEnemy(id, false, 1));
    this.layout(true); this.startPlayerTurn();
  },
  layout(snap) {
    const slot = (i, n) => (COLS - n) / 2 + i;
    this.heroes.forEach((h, i) => { h.vx = slot(i, this.heroes.length); h.vy = HERO_Y; });
    const others = this.enemies.filter(e => !e.boss), boss = this.enemies.find(e => e.boss);
    const order = [...others.filter((_, i) => i % 2 === 0), ...(boss ? [boss] : []), ...others.filter((_, i) => i % 2 === 1)];
    order.forEach((e, i) => { const x = slot(i, order.length); if (snap) e.vx = x; else R.tween(e, { vx: x }, 300); });
  },
  drawCards(h, n) {
    for (let k = 0; k < n; k++) {
      if (!h.draw.length) break; h.hand.push(h.draw.pop());
    }
  },
  income() { const c = this.cards; return Math.min(c.energyMax, c.energyStart + Math.floor((this.turn - 1) / c.energyEvery)); },
  startPlayerTurn() {
    this.heroes.forEach(h => {
      if (h.hp <= 0) return;
      h.shield = 0; h.energy = Math.min(this.cards.energyBank, h.energy + Math.max(0, this.income() - h.curse)); h.curse = 0;
      this.drawCards(h, Math.min(h.hand.length ? this.cards.drawPerTurn : this.cards.handSize, this.cards.handMax - h.hand.length));
    });
    if (this.outOfCards() && !this.canStillWin()) return this.gameOver(false, OUT_MSG);   // 카드도 연계 기술도 화상도 없으면 바로 패배
    this.chain = 0;
    this.phase = 'player'; this.selected = this.living()[0] || null; this.pending = null; this.targets = [];
    SFX.play('turn'); if (this.outOfCards()) return this.lastChance(null);
    this.hooks.hud(); this.msg(`${this.turn}턴! 포인트 +${this.income()} · 안 쓰면 모여요(최대 ${this.cards.energyBank})`);
  },

  // ---------- 입력 ----------
  select(h) { if (this.phase === 'player' && h.hp > 0) { this.selected = h; this.hooks.hud(); } },
  tapAt(ux, uy) {
    let best = null, bd = .62;
    for (const e of [...this.heroes, ...this.enemies]) {
      const d = Math.hypot(ux - (e.vx + .5), uy - (e.vy + .5) - .05); if (d < bd * (e.scale || 1)) { bd = d / (e.scale || 1); best = e; }
    }
    if (this.phase === 'target') { if (best && this.targets.includes(best)) return this.runPending(best); return this.cancel(); }
    if (this.phase === 'player' && best && best.team === 'h') this.select(best);
  },
  needFor(fx) { return fx.some(f => f.to === 'enemy') ? 'enemy' : fx.some(f => f.to === 'ally') ? 'ally' : null; },
  availableCombos(h) {
    if (!h || h.hp <= 0 || h.energy < this.cards.comboCost) return [];
    const out = [];
    for (const c of this.cards.combos) {
      if (!c.jobs.includes(h.job)) continue;
      const other = c.jobs.find(j => j !== h.job), p = this.living().find(x => x !== h && x.job === other && x.energy >= this.cards.comboCost);
      if (p) out.push({ combo: c, partner: p });
    }
    return out;
  },
  clickCard(i) {
    if (this.phase === 'target') return this.cancel();
    if (this.phase !== 'player') return;
    const h = this.selected, c = this.card(h.hand[i]);
    if (h.energy < c.cost) { this.msg('포인트가 부족해요!'); return; }
    this.begin({ kind: 'card', h, i, c, fx: c.fx });
  },
  clickCombo(k) {
    if (this.phase === 'target') return this.cancel();
    if (this.phase !== 'player') return;
    const av = this.availableCombos(this.selected)[k]; if (!av) return;
    this.begin({ kind: 'combo', h: this.selected, partner: av.partner, c: av.combo, fx: av.combo.fx });
  },
  begin(p) {
    const need = this.needFor(p.fx); this.pending = p;
    if (!need) return this.runPending(null);
    const cands = need === 'enemy' ? this.enemies : this.living();
    if (need === 'enemy' && cands.length === 1) return this.runPending(cands[0]);
    this.targets = cands; this.phase = 'target'; this.hooks.hud(); this.msg(need === 'enemy' ? '👆 공격할 괴물을 터치!' : '👆 도울 친구를 터치!');
  },
  cancel() { this.pending = null; this.targets = []; this.phase = 'player'; this.hooks.hud(); this.msg('취소했어요'); },
  async runPending(target) {
    const p = this.pending, s = this.session; this.pending = null; this.targets = []; this.phase = 'busy';
    const { h } = p; let mult;
    if (p.kind === 'card') {
      SFX.play('card'); h.energy -= p.c.cost; h.spent.push(h.hand.splice(p.i, 1)[0]); this.hooks.hud();
      const ok = await this.hooks.quiz({ kind: 'card', hero: h, card: p.c }); if (this.stale(s)) return;
      mult = ok ? 1 : .5;
    } else {
      h.energy -= this.cards.comboCost; p.partner.energy -= this.cards.comboCost; this.hooks.hud();
      const a = await this.hooks.quiz({ kind: 'combo', hero: h, partner: p.partner, card: p.c }); if (this.stale(s)) return;
      const b = await this.hooks.quiz({ kind: 'combo', hero: p.partner, partner: h, card: p.c }); if (this.stale(s)) return;
      mult = a && b ? 2 : (a || b) ? 1 : .5;
      if (mult === 2) SFX.play('combo');
      R.float(mult === 2 ? '🔗 콤보 대성공! x2' : mult === 1 ? '🔗 콤보!' : '🔗 콤보 약해요', h.vx, h.vy - .6, mult === 2 ? '#ffd54a' : '#fff');
    }
    this.chain = (this.chain || 0) + 1;
    if (this.chain >= 2) { const b = Math.min(4, this.chain - 1); mult *= 1 + .25 * b; SFX.play('combo'); R.float(`🔥 ${this.chain}연속! 효과 +${b * 25}%`, h.vx, h.vy - .9, '#ff9f43', true); }
    await this.applyFx(p.fx, h, target, mult, s); if (this.stale(s)) return;
    if (this.chain >= 3 && this.chain % 3 === 0 && this.enemies.some(e => e.boss)) {
      const v = 2 + this.chain; SFX.play('boom'); R.shake(10, 300); R.float(`💥 연속 폭발! 전체 ${v}`, COLS / 2 - .5, ENEMY_Y + .6, '#ffd54a', true);
      for (const e of [...this.enemies]) { R.ring(e.vx, e.vy, '#ffd54a'); R.star && R.star(e.vx, e.vy, '#ffd54a'); await this.hurtEnemy(e, v, true); if (this.stale(s)) return; }
    }
    if (!this.enemies.some(e => e.boss)) return this.finishStage();
    if (this.outOfCards()) {   // 마지막 카드를 냈어도 연계 기술이나 화상(턴 끝에 터짐)으로 이길 수 있으면 턴 끝까지 기다린다
      if (!this.canStillWin()) return this.gameOver(false, OUT_MSG);
      this.phase = 'player'; return this.lastChance(h);
    }
    this.phase = 'player'; this.passTo(h);
  },
  // 카드는 바닥났지만 이길 길이 남은 턴: 연계 기술을 쓸 수 있는 용사를 고르고 안내한다
  lastChance(h) {
    const ch = this.living().find(x => this.availableCombos(x).length);
    this.selected = ch || h || this.living()[0] || null; this.hooks.hud();
    this.msg(`🃏 카드를 다 썼어요! ${ch ? '연계 기술을 쓰거나 ' : ''}▶ 턴 끝 (턴이 끝날 때 대장이 살아 있으면 패배)`);
  },
  // 한 화면을 돌려가며 쓰므로, 카드를 낸 뒤 다음 용사 차례로 자동으로 넘겨준다
  passTo(from) {
    const n = this.heroes.length, start = this.heroes.indexOf(from);
    const can = h => h.hp > 0 && h.energy > 0 && h.hand.some(id => this.card(id).cost <= h.energy);
    for (let k = 1; k <= n; k++) { const h = this.heroes[(start + k) % n]; if (can(h)) {
      this.selected = h; this.hooks.hud(); this.msg((this.chain ? `🔥 ${this.chain}연속! ` : '') + (h === from ? `${h.name}, 한 번 더!` : `👉 ${h.name} 차례! 태블릿을 넘겨주세요`)); return; } }
    this.hooks.hud(); this.msg('모두 카드를 다 썼어요! ▶ 턴 끝을 눌러요');
  },

  // ---------- 효과 ----------
  async applyFx(fxs, src, target, mult, s) {
    const sc = (v, min = 1) => Math.max(min, Math.floor(v * mult));
    const heroTargets = to => to === 'self' ? [src] : to === 'ally' ? [target] : this.living();
    const enTargets = to => to === 'all' ? [...this.enemies] : [target];
    for (const f of fxs) {
      if (this.stale(s)) return;
      if (!this.enemies.some(e => e.boss) && ['dmg', 'burn', 'freeze'].includes(f.t)) break;
      if (f.t === 'dmg') {
        const ts = enTargets(f.to).filter(e => this.enemies.includes(e)); if (!ts.length) continue;
        const magic = src.job === 'mage';
        if (src.melee) { const t0 = ts[0]; SFX.play('whoosh'); await this.lunge(src, t0.vx - src.vx, t0.vy - src.vy, true); }
        else if (f.to === 'all') { SFX.play(magic ? 'magic' : 'shoot'); await R.shoot(src.fx, [src.vx, src.vy], [COLS / 2 - .5, ENEMY_Y], 330); SFX.play('boom'); R.shake(8, 250); }
        else { SFX.play(magic ? 'magic' : 'shoot'); await R.shoot(src.fx, [src.vx, src.vy], [ts[0].vx, ts[0].vy], 300); }
        if (this.stale(s)) return;
        const v = sc(f.v); await Promise.all(ts.map(e => { if (src.melee) { SFX.play('slash'); R.slash(e.vx, e.vy, '#fff'); } R.burst(src.fx, e.vx, e.vy, 5); return this.hurtEnemy(e, v); }));
      } else if (f.t === 'burn') enTargets(f.to).forEach(e => { if (this.enemies.includes(e)) { e.burn += sc(f.v); SFX.play('burn'); R.float('🔥', e.vx, e.vy, '#ff9f43'); } });
      else if (f.t === 'freeze') enTargets(f.to).forEach(e => { if (this.enemies.includes(e)) { e.frozen = Math.min(2, sc(f.v)); SFX.play('freeze'); R.impact(e.vx, e.vy, '#bfeaff'); R.float('❄️ 얼음!', e.vx, e.vy, '#7fd4ff'); } });
      else if (f.t === 'shield') heroTargets(f.to).forEach(h => { if (h.hp > 0) { const v = sc(f.v); h.shield += v; SFX.play('shield'); R.ring(h.vx, h.vy, '#7fd4ff'); R.float('+' + v + '🛡️', h.vx, h.vy, '#7fd4ff'); } });
      else if (f.t === 'heal') heroTargets(f.to).forEach(h => { if (h.hp > 0) { const v = sc(f.v); h.hp = Math.min(h.maxhp, h.hp + v); SFX.play('heal'); R.ring(h.vx, h.vy, '#7dff9a'); R.float('+' + v, h.vx, h.vy, '#4cd964'); R.burst('💚', h.vx, h.vy, 4); } });
      else if (f.t === 'taunt') { src.taunt = 1; SFX.play('block'); R.float('📢 도발!', src.vx, src.vy, '#ffd54a'); }
      else if (f.t === 'draw') this.drawCards(src, mult >= 1 ? f.v : Math.floor(f.v * mult));
      this.hooks.hud(); await R.wait(120);
    }
  },
  async lunge(e, dx, dy, silent) {
    const d = Math.hypot(dx, dy) || 1, k = Math.min(.8, d * .7);
    if (!silent) SFX.play('whoosh');
    await R.tween(e, { ox: dx / d * k, oy: dy / d * k }, 120); R.shake(4, 100); await R.tween(e, { ox: 0, oy: 0 }, 150);
  },
  async hurtEnemy(e, dmg, pierce) {
    if (!pierce) { const ab = Math.min(e.shield, dmg); e.shield -= ab; dmg -= ab; }
    const big = dmg >= 8;
    if (dmg > 0) { e.hp -= dmg; SFX.play(big ? 'bighit' : 'hit'); R.impact(e.vx, e.vy, big ? '#ff9f43' : '#fff', big); R.float('-' + dmg, e.vx, e.vy, big ? '#ff9f43' : '#ffd54a', big); }
    else { SFX.play('block'); R.float('막힘!', e.vx, e.vy, '#7fd4ff'); }
    R.shake(big ? 9 : 4, big ? 220 : 120); e.flash = 1; R.tween(e, { flash: 0 }, 250);
    R.tween(e, { oy: -.2 }, 60).then(() => R.tween(e, { oy: 0 }, 160));   // 맞고 살짝 밀려난다
    await R.wait(big ? 110 : 60);   // 짧은 정지(타격감)
    if (e.hp <= 0) {
      if (e.revive && !e.revived) { e.revived = true; e.hp = e.revive; R.float('되살아났다!', e.vx, e.vy, '#c58cff'); R.burst('💜', e.vx, e.vy, 8); await R.wait(400); }
      else await this.die(e);
    }
  },
  async die(e) {
    if (!this.enemies.includes(e)) return;
    this.enemies.splice(this.enemies.indexOf(e), 1); this.kills++; SFX.play('pop'); R.burst('⭐', e.vx, e.vy, 7); R.impact(e.vx, e.vy, '#ffe27a', true);
    await R.tween(e, { alpha: 0, pop: 1.5 }, 320);
    if (e.boss) await Promise.all([...this.enemies].map(m => this.die(m)));   // 대장이 쓰러지면 졸개도 사라진다
  },
  async hurtHero(h, dmg) {
    const ab = Math.min(h.shield, dmg); h.shield -= ab; dmg -= ab;
    if (dmg > 0) { h.hp = Math.max(0, h.hp - dmg); SFX.play('hurt'); R.impact(h.vx, h.vy, '#ff5a5f', dmg >= 6); R.float('-' + dmg, h.vx, h.vy, '#ff5a5f', dmg >= 6); R.shake(9, 260); R.tween(h, { oy: .15 }, 60).then(() => R.tween(h, { oy: 0 }, 160)); h.flash = 1; R.tween(h, { flash: 0 }, 300); R.burst(this.theme.fx.hit, h.vx, h.vy, 6); }
    else { SFX.play('block'); R.ring(h.vx, h.vy, '#7fd4ff'); R.float('막았다!', h.vx, h.vy, '#7fd4ff'); }
    this.hooks.hud(); await R.wait(300);
  },

  // ---------- 괴물 턴 ----------
  async endTurn() {
    if (this.phase !== 'player') return;
    const s = this.session;
    this.phase = 'enemy'; this.selected = null; this.hooks.hud(); this.msg('괴물들의 차례!'); await R.wait(400); if (this.stale(s)) return;
    for (const e of [...this.enemies]) if (e.burn > 0) { const b = e.burn; e.burn--; await this.hurtEnemy(e, b, true); if (this.stale(s)) return; }
    if (!this.enemies.some(e => e.boss)) return this.finishStage();
    if (this.outOfCards()) return this.gameOver(false, OUT_MSG);   // 카드가 바닥난 채 턴이 끝났는데(화상까지 본 뒤) 대장이 살아 있으면 패배
    for (const e of [...this.enemies]) {
      if (!this.enemies.includes(e)) continue;
      e.shield = 0;
      if (e.frozen > 0) { e.frozen--; R.float('❄️ 못 움직여!', e.vx, e.vy, '#7fd4ff'); await R.wait(500); if (this.stale(s)) return; this.hooks.hud(); continue; }
      const it = e.pat[e.idx % e.pat.length]; e.idx++; await this.enemyAct(e, it, s); if (this.stale(s)) return;
      if (!this.living().length) return this.gameOver(false);
    }
    this.heroes.forEach(h => h.taunt = 0); this.turn++; this.startPlayerTurn();
  },
  async enemyAct(e, it, s) {
    const b = e.bonus || 0;
    if (it.t === 'attack') {
      const tg = this.living().find(h => h.taunt) || this.living()[Math.floor(Math.random() * this.living().length)];
      await this.lunge(e, tg.vx - e.vx, tg.vy - e.vy); await this.defend(e, tg, it.v + b, s);
    } else if (it.t === 'aoe') {
      SFX.play('boom'); R.burst('🔥', COLS / 2 - .5, HERO_Y, 10); R.shake(8, 300);
      for (const h of [...this.living()]) await this.defend(e, h, it.v + b, s);
    } else if (it.t === 'shield') { e.shield = it.v; R.float('🛡️ ' + it.v, e.vx, e.vy, '#7fd4ff'); await R.wait(500); }
    else if (it.t === 'summon') {
      if (this.enemies.length < this.cfg.maxEnemies) { const m = this.addEnemy(it.id, false, 1); SFX.play('summon'); this.layout(false); R.float('➕ 부하 등장!', e.vx, e.vy, '#ffd54a'); await R.wait(600); }
    } else if (it.t === 'curse') { SFX.play('curse'); this.living().forEach(h => { h.curse = 1; R.float('💀 저주', h.vx, h.vy, '#c58cff'); }); this.msg('저주! 다음 턴 포인트가 1 줄어요'); await R.wait(600); }
    else if (it.t === 'rage') { SFX.play('curse'); this.enemies.forEach(m => m.bonus = (m.bonus || 0) + it.v); R.float('😡 분노! 공격력 +' + it.v, e.vx, e.vy, '#ff9f43'); await R.wait(600); }
    this.hooks.hud();
  },
  async defend(e, h, v, s) {
    if (h.hp <= 0 || this.stale(s)) return;   // 판을 나갔으면 방어 퀴즈를 띄우지 않는다
    const ok = await this.hooks.quiz({ kind: 'defend', hero: h, enemy: e, dmg: v }); if (this.stale(s)) return;
    await this.hurtHero(h, Math.ceil(v * (ok ? 1 / 3 : 2 / 3)));   // 정답이면 2/3 를 막고, 오답이면 1/3 만 막는다(방어 반감)
  },

  // ---------- 스테이지 / 종료 ----------
  async finishStage() {
    const s = this.session;
    this.phase = 'clear'; this.selected = null; this.hooks.hud(); this.msg('🎉 스테이지 클리어!'); SFX.play('win'); await R.wait(1000); if (this.stale(s)) return;
    if (this.stage >= this.cfg.stages.length - 1) return this.gameOver(true);
    this.hooks.stageClear();
  },
  outOfCards() { return !this.heroes.some(h => h.hp > 0 && (h.hand.length || h.draw.length)); },
  // 카드가 바닥나도 이번 턴에 이길 길이 남았나: 쓸 수 있는 연계 기술, 또는 턴 끝에 터질 대장의 화상
  canStillWin() { return this.living().some(h => this.availableCombos(h).length) || this.enemies.some(e => e.boss && e.burn > 0); },
  rewardChoices(h) { const own = id => h.deck.filter(x => x === id).length; return this.shuffle(this.cards.jobs[h.job].pool.filter(id => own(id) < 2)).slice(0, 3); },
  gameOver(win, why) { SFX.play(win ? 'win' : 'lose'); this.phase = 'over'; this.hooks.over(win, why); }
};
