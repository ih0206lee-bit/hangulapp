// 테마 로더: 그림/배경/이펙트/색상은 모두 themes/<id>/ 안의 파일로만 정의된다.
// 값이 "img:경로" 이면 이미지, 아니면 이모지/글자.
const Theme = {
  list: [], current: null,
  async init() { this.list = await (await fetch('themes/index.json')).json(); return this.list; },
  async load(id) {
    const base = `themes/${id}/`;
    const t = await (await fetch(base + 'theme.json')).json();
    t.id = id; t.base = base;
    document.getElementById('theme-css').href = base + 'theme.css';
    document.getElementById('bg').style.backgroundImage = t.background ? `url(${base}${t.background})` : '';
    document.getElementById('title').textContent = t.title || '용사 마을 지키기';
    this.current = t; return t;
  },
  html(value) {   // DOM 용 (버튼, 카드 등)
    return value && value.startsWith('img:') ? `<img class="ico" alt="" src="${this.current.base}${value.slice(4)}">` : value;
  }
};
