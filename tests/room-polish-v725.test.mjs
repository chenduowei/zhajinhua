// v7.2.5 房间打磨二：移除 AI 全路径不卡死 / 换座整座轮转 / 菜单去分组线。
// 用户实测三条：移除 AI 只剩自己卡住还没完全修复好；轮转只动名牌不动
// 手牌不够形象且乱；菜单排序好但不要分组分割线（每行已有分割线）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('移除 AI 下标全量重映射：赢家被移除 winner=-1，myIdx 同步', () => {
  assert.match(html, /v7\.2\.5 移除下标全量重映射/);
  const fn = html.slice(html.indexOf('function hostAdjustAI'), html.indexOf('function pickAIPersona'));
  assert.match(fn, /remapEngineIndices\(map\);/);
  assert.match(fn, /if\(wasWinner\) E\.winner = -1;/);
  assert.match(fn, /if\(E\.winner >= E\.players\.length\) E\.winner = -1;/);
  // potResults 先按旧下标剔除再重映射
  assert.ok(fn.indexOf('r.winners = r.winners.filter') < fn.indexOf('remapEngineIndices(map)'));
  // 单机也能补 AI（此前限 host，单机补 AI 静默无效死循环）
  assert.match(fn, /Game\.mode!=='host' && Game\.mode!=='single'/);
});

test('赢家缺席结算呈现兜底：结算条/弹窗照常打开不静默吞', () => {
  assert.match(html, /赢家 AI 已被移除（winner=-1）时结算条照常呈现/);
  assert.match(html, /赢家已被移除时弹窗照常打开/);
  assert.ok(!/if\(!w\)\{ hideResultStrip\(\); return; \}/.test(html));
  assert.match(html, /' 本局结束'/);
  // 关弹窗恒回结算条（resultStripHand 被清也不丢入口）
  assert.match(html, /结算期关弹窗恒回结算条/);
  assert.ok(!/resultStripHand===Game\.view\.handId\) showResultStrip/.test(
    html.slice(html.indexOf('const closeResultModal'), html.indexOf('const closeResultModal') + 600)));
});

test('人数不足出路动态：筹码不足补码、座位满禁用、单机回结算页', () => {
  assert.match(html, /label: canAdd \? '补码并补 AI 开局' : '补码并开局'/);
  assert.match(html, /label: canAdd \? '补 AI 并开局' : '座位已满，无法补 AI', disabled: !canAdd/);
  assert.match(html, /Game\.mode==='host' \? '回座位调整' : '回结算页'/);
  // AI 补码次数用完不再计入可入局人数
  assert.match(html, /p\.isAI && \(p\.rebuyCount\|\|0\) < 3/);
});

test('换座整座轮转：手牌+药丸+名牌整座克隆，节奏统一收敛', () => {
  assert.match(html, /v7\.2\.9 换座两步逻辑/);
  // capture 抓整座而非名牌
  const cap = html.slice(html.indexOf('function swapPlateEl'), html.indexOf('function playSwapAnim'));
  assert.match(cap, /querySelector\(`\.seat\[data-seat="\$\{seat\}"\]`\)/);
  assert.ok(!cap.includes('.plate`'));
  assert.match(cap, /node\.querySelectorAll\('\.bubble, \.follow-tag, \.look-tag'\)/);
  // 统一时长/错峰/微放大上限，未换座者同拍
  assert.match(html, /Math\.min\(700, 340 \+ effK\*80\)/); // v7.2.9 两步时长（v7.3.1 按最短弧 effK）克制（v7.3.1 按最短弧 effK）
  assert.match(html, /const stagger = 25;/);
  assert.ok(!html.includes('lift*0.03')); // v7.2.9 删中点放大
  assert.ok(!/duration:mover \? dur : 640/.test(html));
  // 目标整座隐藏 + 终点缩放对齐目标座尺寸
  assert.match(html, /\.seat\.swap-hidden > \*/);
  assert.match(html, /endScX: tr\.width\/it\.rect\.width, endScY: tr\.height\/it\.rect\.height/);
});

test('菜单去分组分割线：排序不变，每行自带分割线保留', () => {
  const menu = html.slice(html.indexOf('id="game-menu"'), html.indexOf('id="game-menu"') + 6000);
  assert.ok(!menu.includes('gm-sep'));
  assert.ok(!html.includes('.gm-sep{'));
  assert.match(html, /\.fold-head,\.gm-row,\.seat-row\{ border-bottom:1px solid var\(--hairline-soft\); \}/);
  const order = ['btn-swap','btn-summary-peek','btn-theme-menu','btn-transfer','btn-settle','btn-exit'];
  const pos = order.map(id => menu.indexOf(`id="${id}"`));
  assert.deepEqual(pos, pos.slice().sort((a,b)=>a-b));
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});

test('首页胶囊光学补偿：边框/底色提存在感，v7.2.7 实际高主档+4px', () => {
  assert.match(html, /v7\.2\.5 光学补偿后用户仍实测/);
  const card = html.slice(html.lastIndexOf('#screen-home .home-main-row .id-card{'));
  const cardBlock = card.slice(0, card.indexOf('#screen-home .home-main-row .id-card .avatar{'));
  assert.match(cardBlock, /height:var\(--home-id-h\); min-height:var\(--home-id-h\);/);
  assert.match(cardBlock, /border-color:rgba\(246,227,174,\.38\);/);
  assert.match(cardBlock, /padding-top:calc\(\(var\(--home-id-h\) - var\(--home-inner-h\)\) \/ 2\);/);
  assert.match(html, /--home-inner-h:44px;/); assert.match(html, /--home-id-h:calc\(var\(--home-main-h\) \+ 4px\);/);
  assert.match(html, /#screen-home \.home-main-row \.btn-start\{\s*height:var\(--home-main-h\);/);
});
