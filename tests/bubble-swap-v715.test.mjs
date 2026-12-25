// v7.1.5 同槽轮换 / 首页同行 / 等宽纠正 / 结算条全文 / 底池不缩小
// 用户提议：牌型胶囊与文字气泡同槽位，发送互动时胶囊暂时退出、
// 气泡停留 3 秒后胶囊淡回，比气泡直接覆盖胶囊好（桌面同口径）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const block = html.slice(html.indexOf('v7.1.5 · 同槽轮换'));
assert.ok(block.length > 500, '缺 v7.1.5 CSS 块');

test('同槽轮换：胶囊淡出下沉退出、气泡延迟淡入，两元素不同时可见', () => {
  assert.match(block, /\.seat-hand-label\{ transition:opacity \.18s var\(--ease-io\), transform \.18s var\(--ease-io\); \}/);
  assert.match(block, /\.seat-hand-label\.swapped-out\{ opacity:0; transform:translateX\(-50%\) translateY\(4px\) scale\(\.9\); \}/);
  assert.match(block, /\.seat \.bubble\.swap-in\{ animation-delay:\.14s; \}/);
  // attach 时胶囊退出；座位重建时按 Game.bubbles 贴 swapped-out 不闪现
  assert.match(html, /const lab = seatEl\.querySelector\('\.seat-hand-label'\);\s*\n\s*if\(lab\) lab\.classList\.add\('swapped-out'\);/);
  assert.match(html, /seat-hand-label\$\{\(Game\.bubbles && Game\.bubbles\[seatIdx\]\) \? ' swapped-out' : ''\}/);
});

test('同槽轮换时序：首发延迟、连续发送不延迟、过期气泡先淡出胶囊再淡回', () => {
  // 连续发送（旧气泡在场且未淡出）swapIn=false，胶囊保持退出不闪现
  assert.match(html, /entry\.swapIn = !\(Game\.bubbles\[seatIdx\] && !Game\.bubbles\[seatIdx\]\.fading\);/);
  assert.match(html, /entry\.animated \? ' no-anim' : \(entry\.swapIn \? ' swap-in' : ''\)/);
  // 过期：先 fading，210ms 后才删 entry 并摘 swapped-out（顺序断言）
  const exp = html.slice(html.indexOf('entry.fading = true;'), html.indexOf('function attachBubble'));
  assert.ok(exp.indexOf("el.classList.add('fading')") < exp.indexOf("lab.classList.remove('swapped-out')"),
    '气泡淡出在胶囊淡回之前');
  assert.match(exp, /\}, 210\);/);
  // 淡出中座位重建：restore 不提前删 entry、贴回带 fading
  assert.match(html, /if\(entry\.until <= now && !entry\.fading\)\{ delete Game\.bubbles\[k\]; return; \}/);
  assert.match(html, /\+ \(entry\.fading \? ' fading' : ''\);/);
  // 未看牌无胶囊时气泡照常占槽：attach 对 lab 做空守卫
  assert.match(html, /if\(lab\) lab\.classList\.add\('swapped-out'\);/);
});

test('首页同行：头像编辑胶囊与单机对局等宽两列、等高、左右对称', () => {
  assert.match(block, /\.home-main-row:has\(#id-card:not\(\[hidden\]\)\)\{\s*display:grid; grid-template-columns:1fr 1fr; gap:12px; align-items:stretch;\s*\}/);
  assert.match(block, /#screen-home \.home-main-row \.id-card\{\s*max-width:none; width:100%; height:100%; min-height:56px;/);
  assert.match(block, /#screen-home \.home-main-row \.btn-start\{\s*width:100%; max-width:none; height:100%; min-height:56px;/);
  // DOM：id-zone 与 btn-start 同在 home-main-row，恢复面板在行外
  const row = html.slice(html.indexOf('<div class="home-main-row">'), html.indexOf('<div class="home-start">'));
  assert.ok(row.includes('id="id-zone"') && row.includes('id="btn-start"'), '名片与主按钮同行容器');
  assert.ok(row.indexOf('id="btn-start"') < row.indexOf('id="restore-panel"'), '恢复面板在同行之后、行外');
  // 窄屏文字完整：称号只留本身、标题可换行不截断、昵称字号分档收
  assert.match(html, /ct\.textContent = playerLevel\(\);/);
  assert.match(block, /white-space:normal; overflow:visible; text-overflow:clip;/);
  assert.match(block, /@media \(max-width:340px\)\{[\s\S]*?id-card-name\{ font-size:11\.5px; \}/);
});

test('等宽纠正：桌面托盘/结算条同 620（以原互动胶囊为准），手机同宽同左缘', () => {
  assert.match(html, /\.interact-tray\{ width:min\(620px, calc\(100% - 20px\)\); \}/);
  assert.match(html, /\.result-strip\{ width:min\(620px, 100%\); \}/);
  assert.match(html, /\.result-strip\.has-rebuy\{ width:min\(620px, calc\(100% - 20px\)\); \}/);
  assert.doesNotMatch(html, /width:min\(780px/);
});

test('手机结算条与桌面同内容绝不截断：extra 全端显示、文字换行小字自适应', () => {
  assert.match(html, /\.rs-extra\{ display:inline; color:var\(--ink-dim\); \}/);
  assert.doesNotMatch(html, /\.rs-extra\{ display:none; \}/);
  assert.match(block, /\.result-strip \.rs-text\{\s*white-space:normal; overflow:visible; text-overflow:clip; line-height:1\.3;\s*\}/);
  assert.match(block, /@media \(max-width:640px\)\{\s*\.result-strip \.rs-text\{ font-size:clamp\(10\.5px,3\.2vw,12\.5px\); \}/);
  assert.match(block, /@media \(max-width:340px\)\{\s*\.result-strip \.rs-text\{ font-size:10px; \}/);
  // 文案本身含牌型/局数/我的净额（与桌面同一 extraRs）
  assert.match(html, /const extraRs = `<span class="rs-extra">/);
});

test('决胜后底池不变小：无 settled 字号砍档，同尺寸平滑淡出', () => {
  assert.doesNotMatch(html, /\.table-center\.settled \.pot-amount\{ font-size:/);
  assert.doesNotMatch(html, /\.pot-amount\{ transition:font-size/);
  assert.match(block, /\.table-center\.settled \.pot-amount,\.table-center\.settled \.pot-label\{ opacity:0; \}/);
  assert.match(html, /\.pot-amount,\.pot-label\{ transition:opacity \.65s var\(--ease-io\); \}/);
  // 筹码列同尺寸淡出不塌高（桌心几何恒定）
  assert.match(html, /\.table-center\.settled \.pot-chips\{ display:flex; opacity:0;/);
  assert.doesNotMatch(html, /\.table-center\.settled \.pot-chips\{[^}]*height:0;/);
});

test('追加：投掷选人提示走顶部 toast 堆叠，不再贴牌桌中部遮底池', () => {
  // armProp 提示无 dock 特殊落点，与普通 toast 同进顶部堆叠
  assert.match(html, /toast\(`点一位在局玩家的座位，把\$\{PROPS\[kind\]\.name\}扔过去（点空桌取消）`, 2200\);/);
  assert.doesNotMatch(html, /toast-dock/);
  assert.doesNotMatch(html, /'dock'/);
  assert.match(html, /if\(nearHand !== true\)\{ pushToastStack\(msg, ms\); return; \}/);
  // 投掷动画本体保留（弧线飞道具 + 命中气泡）
  assert.match(html, /function flyProp\(fromSeat, toSeat, kind\)/);
  assert.match(html, /showEmojiBubble\(toSeat, def\.emoji\)/);
});

test('追加：名牌胶囊左右间隙对称，封顶同步放宽不截断', async () => {
  // 左内边距补齐到与右侧相等：手机 6/6、桌面 8/8、大屏 9/9、横屏 6/6
  assert.match(block, /\.seat \.plate,\.seat\.me \.plate\{ padding-left:6px; max-width:122px; \}/);
  assert.match(block, /@media \(min-width:641px\)\{\s*\.seat \.plate,\.seat\.me \.plate\{ padding-left:8px; max-width:143px; \}/);
  assert.match(block, /@media \(min-width:1600px\)\{\s*\.seat \.plate,\.seat\.me \.plate\{ padding-left:9px; max-width:169px; \}/);
  assert.match(block, /@media \(orientation:landscape\) and \(max-height:520px\)\{\s*\.seat \.plate,\.seat\.me \.plate\{ padding-left:6px; max-width:124px; \}/);
  // 贴合宽预算真跑：pad=左右内边距和，最坏/旧6字装进新封顶
  const vm = (await import('node:vm')).default;
  const b = html.indexOf('/* @component-polish-begin */');
  const e = html.indexOf('/* @component-polish-end */', b);
  const ctx = {}; vm.createContext(ctx); vm.runInContext(html.slice(b, e), ctx);
  const { plateFitWidth } = vm.runInContext('({ plateFitWidth })', ctx);
  const tiers = [
    [12.6, 12, 24, 8, 17, 122], [13.8, 16, 30, 10, 19, 143],
    [14.6, 16, 32, 12, 20, 152], [15.4, 16, 34, 12, 21, 159],
    [16, 18, 36, 14, 22, 169], [12.2, 12, 23, 8, 16, 119],
    [13, 12, 23, 8, 17, 124],
  ];
  for (const [base, pad, avatar, gap, badge, cap] of tiers) {
    const tier = { base, pad, avatar, gap, badge };
    assert.ok(plateFitWidth('五字昵称啊', '12.3万', tier) <= cap, `base=${base} 最坏装进封顶`);
    assert.ok(plateFitWidth('六个字昵称啊', '12.3万', tier) <= cap, `base=${base} 旧6字装进封顶`);
  }
});

test('追加：已下药丸图标换底池同款立体筹码，档位随金额变色叠片', async () => {
  assert.doesNotMatch(html, /chip-ic/);
  assert.match(block, /\.seat \.bet-pill \.bet-chips \.chip\{ position:absolute; left:0; margin:0;/);
  const vm = (await import('node:vm')).default;
  const b = html.indexOf('function chipFor(amt)');
  const e = html.indexOf('/* 面额拆分', b);
  const ctx = {}; vm.createContext(ctx); vm.runInContext(html.slice(b, e), ctx);
  const { betChipTier, betChipsHTML } = vm.runInContext('({ betChipTier, betChipsHTML })', ctx);
  assert.deepEqual({ ...betChipTier(10) }, { cls: 'c10', n: 1 });
  assert.deepEqual({ ...betChipTier(40) }, { cls: 'c20', n: 1 });
  assert.deepEqual({ ...betChipTier(50) }, { cls: 'c50', n: 2 });
  assert.deepEqual({ ...betChipTier(160) }, { cls: 'c100', n: 2 });
  assert.deepEqual({ ...betChipTier(320) }, { cls: 'c100', n: 3 });
  assert.deepEqual({ ...betChipTier(12800) }, { cls: 'c500', n: 3 });
  const h = betChipsHTML(320, null);
  assert.equal((h.match(/class="chip c100"/g) || []).length, 3);
  assert.match(h, /bottom:0px;z-index:0/); assert.match(h, /bottom:4px;z-index:2/);
  assert.doesNotMatch(h, /pop/);
});

test('追加：档位变化 pop 平滑过渡，座位重建不重播不抖', () => {
  assert.match(block, /\.seat \.bet-pill \.bet-chips\.pop\{ animation:bet-chip-pop \.32s var\(--ease-out\); \}/);
  assert.match(block, /@keyframes bet-chip-pop\{/);
  assert.match(html, /Game\._betTier\[seatIdx\] = \{ key, at:Date\.now\(\) \};/);
  assert.match(html, /if\(Game\._betTier\[seatIdx\]\.at && elapsed < 320\) betPopDelay = -elapsed;/);
  assert.match(html, /else delete Game\._betTier\[seatIdx\];/);
  assert.match(block, /\.seat \.bet-pill \.bet-chips\.pop\{ animation:none !important; \}/);
  assert.match(block, /@media \(max-width:640px\) and \(orientation:portrait\)\{\s*\.seat \.bet-pill \.bet-chips\{ width:14px; height:18px; \}/);
  assert.match(block, /@media \(min-width:641px\)\{\s*\.seat \.bet-pill \.bet-chips\{ width:16px; height:20px; \}/);
});
