// 퀴즈 엔진: 테마와 완전히 분리. data/quiz/*.json 만 읽는다.
const Quiz = {
  decks: {},
  async load(level){
    if (!this.decks[level]) this.decks[level] = await (await fetch(`data/quiz/${level}.json`)).json();
    return this.decks[level];
  },
  shuffle(a){ a = a.slice(); for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; },
  // 카테고리 필터 후 섞은 뽑기 더미를 만든다 (다 쓰면 다시 섞음)
  makePile(deck, cats){ return this.shuffle(deck.cards.filter(c => cats.includes(c.cat))); },
  next(state){
    if (!state.pile.length) state.pile = this.makePile(state.deck, state.cats);
    const c = state.pile.pop();
    return { card: c, choices: this.shuffle([c.a, ...c.wrong]), hinted: false };
  },
  check(round, choice){ return choice === round.card.a; },
  // 힌트: 오답 하나를 지운다 (6살은 보기 3→2개). 이미 썼으면 null
  hint(round){
    if (round.hinted) return null;
    const left = round.choices.filter(c => c !== round.card.a);
    round.hinted = true;
    return left[Math.floor(Math.random()*left.length)];
  }
};
