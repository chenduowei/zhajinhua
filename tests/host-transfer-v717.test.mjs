// v7.1.7 房主转让后原房主变客人实测：互动面板/右上角菜单打开即自动收起。
// 根因：客人 STATE 每秒 showScreen('screen-game')，showScreen 同屏时仍无条件
// 收起临时浮层。修复：同屏整段无操作，真切屏才收起并复位 aria。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function declaration(source, marker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = source.indexOf('{', start);
  assert.notEqual(open, -1, `声明缺少函数体：${marker}`);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}
// 现 showScreen 真切屏时还调 dismissGuideCard / clearNearHandToast，一并补抽真跑
const src = [
  'function clearNearHandToast()',
  'function dismissGuideCard()',
  'function showScreen(id)',
].map(m => declaration(html, m)).join('\n');

function harness(activeId){
  const els = {};
  const mk = (id) => els[id] ??= {
    id, hidden:false, attrs:{},
    classList:{ _s:new Set(id===activeId?['screen','active']:['screen']),
      add(c){ this._s.add(c); }, remove(c){ this._s.delete(c); }, contains(c){ return this._s.has(c); } },
    setAttribute(k,v){ this.attrs[k]=v; },
  };
  ['screen-home','screen-lobby','screen-game'].forEach(mk);
  ['game-menu','interact-tray','log-panel','btn-interact','btn-menu','btn-chat-top'].forEach(mk);
  els['log-panel'].classList.add('open');
  els['btn-interact'].attrs['aria-expanded']='true';
  els['btn-menu'].attrs['aria-expanded']='true';
  els['btn-chat-top'].attrs['aria-expanded']='true';
  const $ = (sel)=> sel==='.screen.active'
    ? Object.values(els).find(e=>e.classList.contains('screen') && e.classList.contains('active')) || null
    : els[sel.slice(1)] || null;
  const $$ = (sel)=> sel==='.screen' ? ['screen-home','screen-lobby','screen-game'].map(mk) : [];
  const document = { querySelectorAll: () => [], querySelector: () => null };
  const ctx = vm.createContext({ $, $$, document, Game: {}, toastTimer: null, clearTimeout });
  vm.runInContext(src, ctx);
  return { els, showScreen: ctx.showScreen };
}

test('同屏 showScreen 无操作：客人每秒 STATE 不收互动盘/菜单/记录面板', () => {
  const { els, showScreen } = harness('screen-game');
  for(let i=0;i<3;i++) showScreen('screen-game'); // 模拟房主每秒广播 STATE
  assert.equal(els['interact-tray'].hidden, false);
  assert.equal(els['game-menu'].hidden, false);
  assert.equal(els['log-panel'].classList.contains('open'), true);
  assert.equal(els['btn-interact'].attrs['aria-expanded'], 'true');
  assert.equal(els['btn-menu'].attrs['aria-expanded'], 'true');
  assert.equal(els['btn-chat-top'].attrs['aria-expanded'], 'true');
  assert.equal(els['screen-game'].classList.contains('active'), true);
});

test('真切屏才收起临时浮层并复位三个入口 aria', () => {
  const { els, showScreen } = harness('screen-game');
  showScreen('screen-home');
  assert.equal(els['screen-home'].classList.contains('active'), true);
  assert.equal(els['screen-game'].classList.contains('active'), false);
  assert.equal(els['interact-tray'].hidden, true);
  assert.equal(els['game-menu'].hidden, true);
  assert.equal(els['log-panel'].classList.contains('open'), false);
  assert.equal(els['btn-interact'].attrs['aria-expanded'], 'false');
  assert.equal(els['btn-menu'].attrs['aria-expanded'], 'false');
  assert.equal(els['btn-chat-top'].attrs['aria-expanded'], 'false');
});

test('客人 STATE 路径仍走 showScreen（协议 v7.2.0 升版见 room-features 测试）', () => {
  assert.match(html, /if\(msg\.view\.phase==='playing'\)\{ Game\.lobbyParked = false; showScreen\('screen-game'\); hideModal\(\); \}/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});
