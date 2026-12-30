// v7.0.7 用户定版名牌胶囊：已下注药丸回手牌与胶囊间距 / 胶囊三区 / 牌型胶囊放大
// 宽度预算真算：解析 v7.0.7 CSS 块各档胶囊宽，按最坏内容断言文字列装得下。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const blockStart = html.indexOf('.seat{ --bet-bottom:41px; }'); // v7.6.0 注释剥离：以药丸/三区胶囊块首规则为锚
const block = html.slice(blockStart, html.indexOf('.follow-bar{', blockStart));
assert.ok(blockStart > 0 && block.length > 1000, '缺名牌胶囊 CSS 块');

test('已下注药丸：手牌与胶囊间距居中，小筹码图标+静态数字（v7.1.4），为0不渲染', () => {
  assert.match(html, /const betPill = plateBetText\(p\.totalBet\)/);
  assert.match(html, /const betTxt = fmtPlateChips\(p\.totalBet\);/);
  assert.match(html, /<div class="bet-pill\$\{betTxt\.length>=5\?' d5':\(betTxt\.length===4\?' d4':''\)\}" aria-hidden="true">\$\{BET_COIN_HTML\}<span class="static-num">\$\{esc\(betTxt\)\}<\/span><\/div>/);
  // 标记顺序：手牌 → 药丸 → 胶囊
  assert.match(html, /<div class="cards" aria-hidden="true">\$\{cards\}<\/div>\$\{betPill\}/);
  // 筹码图标（v7.1.5 底池同款立体筹码叠片，旧极简金环 svg 已删）
  assert.doesNotMatch(html, /chip-ic/);
  assert.match(html, /const BET_COIN_HTML = '<svg class="ic sm bet-coin"/); // v7.4.11 结算底池同款 coin
  // 胶囊内不再有已下段
  assert.doesNotMatch(html, /class="plate-bet"/);
  assert.match(block, /\.seat \.bet-pill\{[^}]*left:50%; bottom:var\(--bet-bottom\);/);
  assert.match(block, /transform:translateX\(-50%\); pointer-events:none;/);
});

test('胶囊三区：左头像（庄家徽左上角）| 中间两行左对齐 | 右侧状态徽章居中', () => {
  assert.match(block, /grid-template-areas:"av nm st" "av ch st";/);
  assert.match(block, /\.seat \.plate \.state-dot\{ position:static; grid-area:st; align-self:center;/);
  // 标记：stateDot 在胶囊末尾（右侧区），不在 avatar-wrap 内；dealerBadge 在头像内
  assert.match(html, /\$\{dealerBadge\}\$\{crownHTMLFor\(view, seatIdx\)\}<\/span>\s*<span class="nm">/); // 字数类挂胶囊，庄家徽在头像内
  assert.match(html, /fmtPlateChips\(dispChips\)\)\}<\/span><\/span>\$\{stateDot\}<\/div>/);
  // 昵称/筹码两行左对齐，筹码不加图标
  assert.match(block, /\.seat \.plate \.nm\{ justify-self:start;/);
  assert.match(block, /\.seat \.plate \.chips\{ display:block; justify-self:start;/);
  assert.doesNotMatch(html, /chipsCls\}">\$\{rollNumHTML\('chips'[^<]*<svg/);
});

test('胶囊全桌等宽：解析各档宽度真算最坏预算（6字+12.3万+徽章）', () => {
  const widths = [...block.matchAll(/\.seat \.plate,\.seat\.me \.plate\{[^}]*?width:(\d+)px/g)]
    .map(m => +m[1]);
  // 手机 140 / 桌面 164 / 176 / 188 / 198 / 矮屏 132 / 横屏 140
  assert.deepEqual(widths, [140, 164, 176, 188, 198, 132, 140]);
  // 每档 [胶囊宽, 内边距左右和, 头像, 间隙和, 徽章, 昵称字号, 筹码字号]
  const tiers = [
    [140, 11, 27, 10, 19, 12, 11.5],
    [164, 13, 32, 12, 20, 14, 13],
    [176, 14, 34, 14, 21, 15, 14],
    [188, 14, 36, 14, 22, 16, 15],
    [198, 15, 38, 16, 23, 17, 16],
    [132, 8, 25, 10, 17, 12, 11],
    [140, 9, 25, 10, 18, 12.5, 11.5],
  ];
  for (const [w, pad, av, gap, badge, nmFs, chFs] of tiers) {
    const textCol = w - pad - av - gap - badge;
    assert.ok(6 * nmFs <= textCol, `${w} 档 6 字昵称 ${6 * nmFs} ≤ 文字列 ${textCol}`);
    // 筹码最坏「12.3万」≈ (3×.6+.3+1)×字号
    assert.ok(3.1 * chFs <= textCol, `${w} 档筹码 12.3万 ≤ 文字列 ${textCol}`);
  }
});

test('横屏矮屏：他人手牌收回 30px 不再压胶囊，药丸有间距落', () => {
  assert.match(block, /@media \(orientation:landscape\) and \(max-height:520px\)\{[\s\S]*?\.seat \.pcard\{ --w:30px; \}/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat,\.table\[data-seats="8"\] \.seat\{\s*height:104px;/);
});

test('牌型胶囊放大：字号/内边距 +约17%，气泡让位同步扩', () => {
  assert.match(block, /\.seat-hand-label \.hand-label\.sm\{ font-size:14px;/);
  assert.match(block, /padding:\.18rem \.8rem;/);
  assert.match(block, /@media \(min-width:1280px\)\{\s*\.seat-hand-label \.hand-label\.sm\{ font-size:15px;/);
  assert.match(block, /@media \(max-width:640px\)\{\s*\.seat-hand-label \.hand-label\.sm\{ font-size:13\.5px;/);
  assert.match(block, /\.seat\.has-hlabel \.bubble\{ top:-47px; \}/);
  assert.match(block, /\.seat-hand-label\{ bottom:calc\(100% \+ 5px\); \}/);
});
