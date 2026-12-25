// v7.0.4 已下注融入名牌 / 状态角标放大 / 手机创建页补位行随座位下移
// 纯函数从 index.html @table-design 标记块抽取真跑；结构断言守住
// 手牌下药丸退役、角标新尺寸、等候卡 flex+网格滚动区不回退。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function tableDesignFns() {
  const b = html.indexOf('/* @table-design-begin */');
  const e = html.indexOf('/* @table-design-end */', b);
  assert.ok(b >= 0 && e > b, 'index.html 缺 @table-design 标记块');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(b, e), ctx);
  return vm.runInContext('({ plateBetText, fmtPlateChips })', ctx);
}

test('已下注文案：为 0 不渲染，有值带「已下」段', () => {
  const { plateBetText } = tableDesignFns();
  assert.equal(plateBetText(0), '');
  assert.equal(plateBetText(undefined), '');
  assert.equal(plateBetText(-5), '');
  assert.equal(plateBetText(10), '已下 10');
  assert.equal(plateBetText(320), '已下 320');
});

test('已下注大额与剩余筹码同一缩写口径', () => {
  const { plateBetText, fmtPlateChips } = tableDesignFns();
  assert.equal(plateBetText(123000), '已下 ' + fmtPlateChips(123000));
  assert.equal(plateBetText(123000), '已下 12.3万');
  assert.equal(plateBetText(99999), '已下 99999');
});

test('已下注药丸在手牌与胶囊间距（v7.0.7 用户定版，推翻 v7.0.4 并入名牌），aria 保留', () => {
  assert.match(html, /<div class="bet-pill" aria-hidden="true">\$\{betChipsHTML\(p\.totalBet, betPopDelay\)\}<span class="static-num">/); // v7.1.4 静态数字
  assert.doesNotMatch(html, /class="plate-bet"/);
  assert.doesNotMatch(html, /class=\\"bet-chip\\"/);
  assert.doesNotMatch(html, /const midRow/);
  assert.match(html, /ariaParts\.push\('本局已下 ' \+ p\.totalBet\)/);
});

test('状态徽章胶囊右侧居中（v7.0.7 用户定版，推翻 v7.0.6 叠加头像），形状编码保留', () => {
  assert.match(html, /grid-template-areas:"av nm st" "av ch st";/);
  assert.match(html, /\.seat \.plate \.state-dot\{ position:static; grid-area:st; align-self:center;/);
  assert.match(html, /\.state-dot\.seen\{background:#0b4a27;color:#b6f5cd;border-radius:6px\}/);
});

test('手机补位行：等候卡 flex、座位网格独立滚动、开始区不浮层遮挡', () => {
  assert.match(html, /\.lobby-wrap\{ display:flex; flex-direction:column; overflow:hidden; \}/);
  assert.match(html, /\.lobby-wrap \.seat-grid\{\s*flex:1 1 auto; min-height:0; overflow-y:auto;/);
  assert.match(html, /\.lobby-foot\{ position:static; \}/);
  assert.match(html, /function scrollLobbySeatsEnd\(list\)/);
  // 房主与客人两条渲染路径都滚到底，补位行始终整行可见
  assert.equal((html.match(/scrollLobbySeatsEnd\(list\);/g) || []).length, 2);
  // 矮屏横屏退回整卡滚动
  assert.match(html, /@media \(max-height:560px\)\{\s*\.lobby-wrap\{ overflow-y:auto; \}/);
});
