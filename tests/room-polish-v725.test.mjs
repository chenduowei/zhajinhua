// v7.2.5 房间打磨二：移除 AI 全路径不卡死 / 换座整座轮转 / 菜单去分组线。
// 用户实测三条：移除 AI 只剩自己卡住还没完全修复好；轮转只动名牌不动
// 手牌不够形象且乱；菜单排序好但不要分组分割线（每行已有分割线）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('移除 AI 下标全量重映射：赢家被移除 winner=-1，myIdx 同步', () => {
  // v7.6.0 注释剥离：以 wasWinner 判定+全量重映射现标识符为锚
  assert.match(html, /const wasWinner = E\.winner === idx;/);
  assert.match(html, /const map = \{\}; old\.forEach\(\(q,i\)=>\{ if\(i!==idx\) map\[i\] = E\.players\.indexOf\(q\); \}\);/);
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
  // 现形态：presentResult 无条件呈现结算条；弹窗 w 缺席兜底空对象、标题回落「本局结束」
  assert.match(html, /function presentResult\(view\)\{\s*showResultStrip\(view\);\s*\}/);
  assert.match(html, /const w = view\.players\[view\.winner\] \|\| \{ name:'', handLabel:'', potWon:0, totalBet:0, cards:null \};/);
  assert.match(html, /!view\.players\[view\.winner\]\s*\n\s*\? '本局结束'/);
  assert.ok(!/if\(!w\)\{ hideResultStrip\(\); return; \}/.test(html));
  assert.match(html, /'本局结束'/);
  // 关弹窗恒回结算条（resultStripHand 被清也不丢入口）
  assert.match(html, /const closeResultModal = \(\)=>\{\s*hideModal\(\);[\s\S]{0,200}?if\(Game\.view && Game\.view\.phase==='ended'\) showResultStrip\(Game\.view\);/);
  assert.ok(!/resultStripHand===Game\.view\.handId\) showResultStrip/.test(
    html.slice(html.indexOf('const closeResultModal'), html.indexOf('const closeResultModal') + 600)));
});

test('人数不足出路动态：筹码不足补码、座位满禁用、单机回结算页', () => {
  assert.match(html, /label: canAdd \? '补码并补 AI 开局' : '补码并开局'/);
  assert.match(html, /label: canAdd \? '补 AI 并开局' : '座位已满，无法补 AI', disabled: !canAdd/);
  assert.match(html, /label: '回结算页'/);
  // AI 补码次数用完不再计入可入局人数
  assert.match(html, /p\.isAI && \(p\.rebuyCount\|\|0\) < 3/);
});

test('换座整座轮转：手牌+药丸+名牌整座克隆，节奏统一收敛', () => {
  assert.match(html, /const disp1Of = it => \(\(it\.to - anchor\) % n \+ n\) % n;/);
  assert.match(html, /const step1Dur =[\s\S]*?const step2Dur =/);
  // capture 抓整座而非名牌
  const cap = html.slice(html.indexOf('function swapPlateEl'), html.indexOf('function playSwapAnim'));
  assert.match(cap, /querySelector\(`\.seat\[data-seat="\$\{seat\}"\]`\)/);
  assert.ok(!cap.includes('.plate`'));
  assert.match(cap, /node\.querySelectorAll\('\.bubble, \.follow-tag, \.look-tag'\)/);
  // 统一时长/错峰/微放大上限，未换座者同拍
  // 椭圆弧现形态：归一化极坐标 pol + posAt 按 Rx/Ry 还原
  assert.match(html, /const pol = r => \{ const u=\(r\.left\+r\.width\/2-C\.x\)\/Rx, v=\(r\.top\+r\.height\/2-C\.y\)\/Ry;/);
  assert.match(html, /const cx = C\.x \+ Math\.cos\(a\)\*r\*Rx/);
  const swapFn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));
  assert.ok(!/delay\s*:/.test(swapFn), '换座动画不应有错峰 delay'); // 不错峰
  assert.ok(!html.includes('lift*0.03')); // v7.2.9 删中点放大
  assert.ok(!/duration:mover \? dur : 640/.test(html));
  // 目标整座隐藏 + v7.3.6 零缩放（克隆与真座同尺寸只平移）
  assert.match(html, /\.seat\.swap-hidden > \*/);
  assert.match(html, /translate3d/);
  assert.ok(!html.includes('endScX'));
});

test('菜单去分组分割线：排序不变，行间分割线保留（v7.4.21 改挂后续可见行顶部）', () => {
  const menu = html.slice(html.indexOf('id="game-menu"'), html.indexOf('id="game-menu"') + 6000);
  assert.ok(!menu.includes('gm-sep'));
  assert.ok(!html.includes('.gm-sep{'));
  assert.match(html, /\.game-menu \.gm-row:not\(\[hidden\]\) ~ \.gm-row:not\(\[hidden\]\)\{ border-top:1px solid var\(--hairline-soft\); \}/);
  const order = ['btn-swap','btn-summary-peek','btn-theme-menu','btn-transfer','btn-settle','btn-exit'];
  const pos = order.map(id => menu.indexOf(`id="${id}"`));
  assert.deepEqual(pos, pos.slice().sort((a,b)=>a-b));
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});

test('首页胶囊光学补偿：边框/底色提存在感，v7.2.7 实际高主档+4px', () => {
  // 光学补偿现形态：胶囊底色提亮 color-mix（注释已剥离）
  assert.match(html, /background:linear-gradient\(180deg,\s*color-mix\(in srgb, var\(--panel\) 78%, white 14%\)/);
  const card = html.slice(html.lastIndexOf('#screen-home .home-main-row .id-card{'));
  const cardBlock = card.slice(0, card.indexOf('#screen-home .home-main-row .id-card .avatar{'));
  assert.match(cardBlock, /height:var\(--home-id-h\); min-height:var\(--home-id-h\);/);
  assert.match(cardBlock, /border-color:rgba\(246,227,174,\.38\);/);
  assert.match(cardBlock, /padding-top:calc\(\(var\(--home-id-h\) - var\(--home-inner-h\)\) \/ 2\);/);
  assert.match(html, /--home-inner-h:44px;/); assert.match(html, /--home-id-h:calc\(var\(--home-main-h\) \+ 4px\);/);
  assert.match(html, /#screen-home \.home-main-row \.btn-start\{\s*height:var\(--home-main-h\);/);
});
