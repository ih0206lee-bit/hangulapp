'use strict';
// 앱과 같은 코드(data.js + syllable.js)를 Node에서 불러옵니다. 선택적으로 content.json 내용을 적용합니다.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
function load(content) {
  const code = fs.readFileSync(path.join(root, 'data.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'tools', 'fit', 'sylbox.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'syllable.js'), 'utf8') +
    '\n;this.api={jamoIssues,normalizeStrokes,CONS,VOWS,WORDS,FRIENDS,CHO,JUNG,JONG,FIN,compose,syllPieces,syllStrokes,syllIssues,canWrite,LIMITS,jamo};';
  const ctx = {}; vm.createContext(ctx); vm.runInContext(code, ctx);
  const api = ctx.api;
  if (content) {
    api.CONS.splice(0, api.CONS.length, ...content.cons); api.VOWS.splice(0, api.VOWS.length, ...content.vows);
    api.WORDS.splice(0, api.WORDS.length, ...content.words); api.FRIENDS.splice(0, api.FRIENDS.length, ...content.friends);
  }
  return api;
}
module.exports = { load, root };
