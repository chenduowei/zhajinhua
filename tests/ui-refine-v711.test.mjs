// v7.1.1 用户澄清六条：胶囊同字号贴合宽度 / 判定条精简自适应 /
// 手机牌型胶囊调小 / 已下药丸居中极简图标 / 结算条去底池 / 自己牌亮开不翻回
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：以胶囊贴合首条现标识符为界
const block = html.slice(html.indexOf('--nm-base:12.6px; width:max-content; max-width:118px;'));
assert.ok(block.length > 500, '缺胶囊贴合 CSS 块（v7.6.0 现标识符）');

function polishFns() {
  // v7.6.0 注释剥离：纯函数块以 rollNumValue → rollTextEm 现标识符为界
  const b = html.indexOf('function rollNumValue(text)');
  const e = html.indexOf('function rollTextEm(t)', b);
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(b, e), ctx);
  return vm.runInContext('({ nameFontScale, nameLenCls, plateFitWidth, duelPillFontSize, myCardsStayUp })', ctx);
}

test('胶囊同字号：昵称与筹码共用 --nm-base×倍率，阶梯单调，CSS 与纯函数一致', () => {
  const { nameFontScale } = polishFns();
  const scales = [1, 2, 3, 4, 5, 6].map(nameFontScale);
  assert.deepEqual(scales, [1.22, 1.16, 1.09, 1.02, 0.95, 0.78]);
  for (let i = 1; i < scales.length; i++) assert.ok(scales[i] < scales[i - 1]);
  // 两行同一 font-size 规则（含 d5/d7 不再缩字号）
  assert.match(block, /\.seat \.plate \.nm,\.seat \.plate \.chips,\.seat \.plate \.chips\.d5,\.seat \.plate \.chips\.d7\{\s*font-size:calc\(var\(--nm-base\) \* var\(--nm-scale,1\)\);/);
  for (const [n, sc] of [[1, '1.22'], [2, '1.16'], [3, '1.09'], [4, '1.02'], [5, '0.95'], [6, '0.78']])
    assert.match(block, new RegExp(`\\.plate\\.nm-len${n}\\{ --nm-scale:${sc.replace('.', '\\.')}; \\}`));
  // 倍率挂胶囊（两行共用），昵称 span 只留 .nm
  assert.match(html, /<div class="plate \$\{nmCls\.split\(' '\)\[1\]\}/);
  assert.match(html, /<span class="nm">\$\{esc\(p\.name\)\}<\/span>/);
});

test('胶囊宽度贴合：max-content 短名更窄，最坏情况装进各档封顶', () => {
  const { plateFitWidth } = polishFns();
  assert.match(block, /width:max-content;/);
  assert.match(block, /grid-template-columns:auto auto auto;/);
  // 各档 [base, pad, avatar, gap, badge, maxWidth]
  const tiers = [
    [12.6, 12, 24, 8, 17, 122],  // 手机（v7.1.5 左右内边距 6/6 对称）
    [13.8, 16, 30, 10, 19, 143], // 桌面 641–1023（8/8）
    [14.6, 16, 32, 12, 20, 152], // ≥1024
    [15.4, 16, 34, 12, 21, 159], // ≥1280
    [16, 18, 36, 14, 22, 169],   // ≥1600（9/9）
    [12.2, 12, 23, 8, 16, 119],  // 矮屏
    [13, 12, 23, 8, 17, 124],    // 横屏
  ];
  for (const [base, pad, avatar, gap, badge, cap] of tiers) {
    const tier = { base, pad, avatar, gap, badge };
    const worst = plateFitWidth('五字昵称啊', '12.3万', tier);
    assert.ok(worst <= cap, `base=${base} 最坏贴合宽 ${worst.toFixed(1)} ≤ 封顶 ${cap}`);
    const legacy = plateFitWidth('六个字昵称啊', '12.3万', tier);
    assert.ok(legacy <= cap, `base=${base} 旧6字贴合宽 ${legacy.toFixed(1)} ≤ 封顶 ${cap}`);
    // 短昵称 + 常规筹码明显更窄（不留空隙）
    const short = plateFitWidth('阿稳', '1990', tier);
    assert.ok(short < worst - base, `base=${base} 短名胶囊 ${short.toFixed(1)} 明显窄于最坏 ${worst.toFixed(1)}`);
    // 筹码比昵称宽时文字列由筹码决定（贴合不截断）
    assert.ok(plateFitWidth('虎', '98765', tier) > plateFitWidth('虎', '990', tier));
  }
  // CSS 封顶与预算表一致
  const caps = [...block.matchAll(/max-width:(\d+)px; height:\d+px;/g)].map(m => +m[1]);
  assert.deepEqual(caps, [118, 138, 147, 154, 163, 115, 120, 108]); // 末项 v7.3.0 横屏 7-8 人收窄档
});

test('判定药丸精简自适应：去底池段、字号按文案与槽位宽真算、房号签让位', () => {
  const { duelPillFontSize } = polishFns();
  // 长文案在窄槽位缩字号、短文案用上限、下限保可读
  const long = '五字昵称啊 豹子A 胜 四字玩家 · 净 +54321';
  assert.ok(duelPillFontSize(long, 260) >= 11.5, '390 宽让位后槽位 ~260 字号可读');
  assert.ok(duelPillFontSize(long, 200) < duelPillFontSize(long, 260));
  assert.equal(duelPillFontSize('阿稳 胜 大炮', 260), 13.5);
  assert.equal(duelPillFontSize(long, 80), 9);
  // 文案去底池、只报净额；结算条同样去底池
  assert.ok(!/底池 \$\{data\.winAmount\}/.test(html), '判定药丸不再报底池');
  assert.match(html, /const winTxt = \(data\.final && data\.winNet != null\)\s*\n\s*\? ` · 净 \$\{data\.winNet>0\?'\+':\(data\.winNet<0\?'−':''\)\}\$\{fmtChips\(Math\.abs\(data\.winNet\)\)\}` : '';/);
  assert.ok(!/底池 \$\{potAmt\}/.test(html), '结算条不再报底池');
  assert.match(html, /<span class="rs-round">第 \$\{view\.handId\} 局<\/span>\$\{resultNetHTML\(myNetRs\)\}/); // v7.7.0 结算条左栏：局数胶囊 + 净额
  // 接线：估算 + 实测兜底逐档收小；判定期间房号签让位
  assert.match(html, /duelPillFontSize\(pill\.textContent, avail\)/);
  assert.match(html, /txtEl\.scrollWidth > txtEl\.clientWidth/);
  assert.match(block, /\.topbar:has\(\.duel-pill:not\(\[hidden\]\)\) #pill-room\{ display:none; \}/);
});

test('手机牌型胶囊调小、已下药丸居中补偿、筹码图标立体叠片（v7.1.5）', () => {
  assert.match(block, /\.seat-hand-label \.hand-label\.sm\{ font-size:12\.5px; padding:\.12rem \.6rem; \}/);
  assert.match(block, /\.seat-hand-label \.hand-label\.sm\{ font-size:11\.5px;/); // 横屏
  // 药丸横向居中点补偿 + 贴边胶囊内移收一档
  assert.match(block, /\.seat \.bet-pill\{ transform:translateX\(calc\(-50% \+ var\(--pill-dx,0px\)\)\); \}/);
  assert.match(block, /\.seat\.pos-edge-l\{ --edge-dx:10px; --pill-dx:10px; \}/);
  assert.match(block, /\.seat\.pos-edge-r\{ --edge-dx:-10px; --pill-dx:-10px; \}/);
  assert.match(block, /\.seat\.pos-edge-l \.cards, \.seat\.pos-edge-l \.plate,\s*\n\s*\.seat\.pos-edge-r \.cards, \.seat\.pos-edge-r \.plate\{ transform:translateX\(calc\(-50% \+ var\(--edge-dx, 0px\)\)\); \}/);
  // v7.1.5 图标换底池同款立体筹码叠片，旧极简金环 svg 已删
  assert.doesNotMatch(html, /chip-ic/);
  assert.doesNotMatch(html, /function betChipTier/); // v7.1.6 图标不随金额变化
});

test('自己牌亮开不翻回：登记口径与保持逻辑真跑', () => {
  const { myCardsStayUp } = polishFns();
  // 已登记本局 → 保持亮开（无论输赢/阶段）
  assert.equal(myCardsStayUp({ revealedHand: 7, handId: 7, coverMine: false }), true);
  // 新一局局号不同 → 自动失效
  assert.equal(myCardsStayUp({ revealedHand: 7, handId: 8, coverMine: false }), false);
  // 从未亮开（闷赢遮蔽/弃牌独赢）→ 不保持，照旧扣着
  assert.equal(myCardsStayUp({ revealedHand: 0, handId: 7, coverMine: false }), false);
  assert.equal(myCardsStayUp(null), false);
  // 登记条件：翻开拍 + 本人参战 + 已看牌/败方/决胜亮明
  assert.match(html, /srR\.shown && meR/);
  assert.match(html, /\(meR\.seen \|\| srR\.loser===view\.you \|\| srR\.final\)/);
  assert.match(html, /Game\.myRevealedHand = view\.handId;/);
  // hideOwn 被 stayUp 豁免；座位渲染与标签同口径
  assert.match(html, /!p\.seen && !stayUp;/);
  assert.match(html, /seatConfirm \|\| stayUp\)/);
  assert.match(html, /const myStayUp = isMeSeat && myCardsStayUp/);
});
