// v7.0.6 toast 全场景顶部居中 / 等候网格禁横滚 / 名牌胶囊重设计
// 宽度预算真算：解析 index.html v7.0.6 CSS 块的各档胶囊宽与头像宽，
// 按最坏内容（6 字昵称 / 筹码 12.3万 / 已下 98765）断言文字列装得下。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：以现标识符为界（toast 顶部居中首条 → 名牌定版首条 .seat --bet-bottom）
const block = html.slice(html.indexOf('.toast-stack{ left:50%; right:auto; bottom:auto; transform:translateX(-50%);'), html.indexOf('.seat{ --bet-bottom:41px; }'));
assert.ok(block.length > 1000, '缺 toast/名牌 CSS 块（v7.6.0 现标识符）');

test('toast 全场景统一顶部居中，右下角落点退役', () => {
  assert.match(block, /\.toast-stack\{ left:50%; right:auto; bottom:auto; transform:translateX\(-50%\);/);
  assert.match(block, /top:calc\(env\(safe-area-inset-top,0px\) \+ 10px\); align-items:center;/);
  // 手机顶栏下方空区
  assert.match(block, /@media \(max-width:640px\)\{\s*\.toast-stack\{ top:calc\(env\(safe-area-inset-top,0px\) \+ 50px\); \}/);
  // 桌面展开横向铺开不向下压顶部座位，手机展开限高滚动
  assert.match(block, /\.toast-stack\.expanded\{ flex-direction:row;/);
  assert.match(block, /\.toast-stack\.expanded\{ max-height:min\(34dvh,168px\); overflow-y:auto;/);
  // 比牌判定药丸占顶栏中央时 toast 下移避让
  assert.match(block, /body:has\(#duel-pill:not\(\[hidden\]\)\) \.toast-stack\{/);
  // 折叠露边按本条实际高度算，堆叠底边不撑高
  assert.match(html, /\(4 - it\.el\.offsetHeight\) \+ 'px'/); // v7.3.6 露边 4px
});

test('等候座位网格禁横滚：overflow-x 明示、列宽防撑、细滚动条预留槽位', () => {
  assert.match(block, /\.lobby-wrap \.seat-grid\{ overflow-x:hidden; overflow-y:auto;/);
  assert.match(block, /grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\);/);
  assert.match(block, /scrollbar-gutter:stable;/);
  assert.match(block, /\.lobby-wrap \.seat-grid::-webkit-scrollbar\{ width:4px; \}/);
  assert.match(block, /\.seat-chip\{ min-width:0; overflow:hidden; \}/);
});

test('名牌胶囊 v7.0.6 块保留（toast/禁横滚仍生效；胶囊排版已被 v7.0.7 用户定版取代）', () => {
  assert.match(block, /\.seat \.plate \.dealer-badge\{ top:-6px; left:-6px;/);
  assert.doesNotMatch(html, /isMeSeat\?'（你）':''/);
  assert.match(html, /ariaParts = \[p\.name \+ \(isMeSeat \? '（你）' : ''\)\]/);
  // 现行三区布局见 tests/plate-design-v707.test.mjs
  assert.match(html, /grid-template-areas:"av nm st" "av ch st";/);
});

test('名牌胶囊全桌等宽：解析各档宽度真算最坏预算', () => {
  const widths = [...block.matchAll(/\.seat \.plate,\.seat\.me \.plate\{[^}]*?width:(\d+)px/g)]
    .map(m => +m[1]);
  // 手机 144 / 桌面 168 / 178 / 188 / 198 / 矮屏 140 / 横屏 146
  assert.deepEqual(widths, [144, 168, 178, 188, 198, 140, 146]);
  // 每档 [胶囊宽, 内边距左右和, 头像, 间隙, 昵称字号, 筹码字号]
  const tiers = [
    [144, 13, 30, 7, 13, 12],
    [168, 15, 34, 8, 14, 13],
    [178, 15, 36, 8, 15, 14],
    [188, 15, 38, 8, 16, 15],
    [198, 15, 40, 8, 17, 16],
    [140, 11, 28, 7, 12.5, 11.5],
  ];
  for (const [w, pad, av, gap, nmFs, chFs] of tiers) {
    assert.ok(widths.includes(w), `CSS 含胶囊宽 ${w}`);
    const textCol = w - pad - av - gap;
    assert.ok(6 * nmFs <= textCol, `${w} 档 6 字昵称 ${6 * nmFs} ≤ 文字列 ${textCol}`);
    // 筹码行最坏两案取大（见 v6102 同款预算注释）
    const betSeg = 2 * .86 * 11 + 5 * .6 * 11 + 6;
    const chipsW = Math.max((3 * .6 + .3 + 1) * 11 + betSeg, 4 * .6 * chFs + betSeg);
    assert.ok(chipsW <= textCol, `${w} 档筹码行 ${chipsW.toFixed(1)} ≤ 文字列 ${textCol}`);
  }
  // 自己与他人同宽（同一选择器组），贴边座位内移防出屏
  // v7.8.11 贴边座位不再只挪名牌（会与手牌偏心），整组共用 --edge-dx 向内让位、中心同轴
  assert.ok(!/\.seat\.pos-edge-[lr] \.plate\{ transform:translateX\(-\d+%\); \}/.test(html), '旧只挪名牌的贴边规则已删');
  assert.match(html, /\.seat\.pos-edge-l \.cards, \.seat\.pos-edge-l \.plate,\s*\n\s*\.seat\.pos-edge-r \.cards, \.seat\.pos-edge-r \.plate\{ transform:translateX\(calc\(-50% \+ var\(--edge-dx, 0px\)\)\); \}/);
});
