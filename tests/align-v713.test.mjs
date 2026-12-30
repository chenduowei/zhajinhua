// v7.1.3 用户实测四条对齐：托盘/结算条等宽、复制战绩等高、
// 名牌筹码全桌同高、已下药丸数字不截断
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离后版本块注释已删：以该块首条规则为锚（托盘等宽），其后即原 v7.1.3 块
const blockStart = html.indexOf('.interact-tray{ width:min(620px, calc(100% - 20px)); }');
assert.notEqual(blockStart, -1, '缺 v7.1.3 CSS 块（托盘等宽规则）');
const block = html.slice(blockStart);
assert.ok(block.length > 300, '缺 v7.1.3 CSS 块');

function declaration(marker) {
  const start = html.indexOf(marker);
  assert.notEqual(start, -1, `源码缺少声明：${marker}`);
  const open = html.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  assert.fail(`声明未闭合：${marker}`);
}

function polishFns() {
  // @component-polish 标记已随注释剥离删除，改按声明抽取
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(
    declaration('function nameFontScale(len)') + '\n' +
    declaration('function plateFitWidth(name, chipsText, tier)'), ctx);
  return vm.runInContext('({ nameFontScale, plateFitWidth })', ctx);
}

test('互动托盘与结算条等宽：以原托盘 620 为准（v7.1.5 纠正）、手机同减坞内边距', () => {
  assert.match(block, /\.interact-tray\{ width:min\(620px, calc\(100% - 20px\)\); \}/);
  assert.match(block, /\.result-strip\{ width:min\(620px, 100%\); \}/);
  assert.match(block, /\.result-strip\.has-rebuy\{ width:min\(620px, calc\(100% - 20px\)\); \}/);
});

test('复制战绩与右侧按钮等高：去 invite-copy margin-top、同高同圆角等分宽', () => {
  assert.match(block, /#summary-mask \.btn-row\{ align-items:stretch; \}/);
  assert.match(block, /#summary-mask \.btn-row \.btn\{\s*flex:1 1 0; min-width:0;\s*height:48px; min-height:48px; margin-top:0;/);
  assert.match(block, /border-radius:var\(--r-pill\);/);
});

test('名牌筹码全桌同高：字号恒定 --nm-base 不随昵称字数倍率', () => {
  assert.match(block, /\.seat \.plate \.chips,\.seat \.plate \.chips\.d5,\.seat \.plate \.chips\.d7\{\s*font-size:var\(--nm-base\); line-height:1\.12;\s*height:calc\(var\(--nm-base\) \* 1\.12\);/);
  // 宽度预算真跑：筹码按 base 算，最坏/旧6字仍装进各档封顶
  const { plateFitWidth } = polishFns();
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
    // 筹码宽与昵称字数无关：1 字名与 5 字名同筹码时文字列下限一致
    const one = plateFitWidth('虎', '98765', tier);
    assert.ok(one > pad + avatar + gap + badge + 3 * base * 0.6, '筹码按 base 计宽');
  }
});

test('数字不截断：位列行盒 1.24em（v7.1.4 底池）、JS 位移同乘、纵向不裁', () => {
  assert.match(html, /\.roll-col\{ height:1\.24em; margin:-\.12em 0; \}/); // v7.1.4 块
  assert.match(html, /\.roll-strip > span\{ height:1\.24em; line-height:1\.24; \}/);
  assert.match(block, /\.roll-num\{ overflow:visible; clip-path:inset\(-\.14em 0\); align-items:center; \}/);
  // 三处初始位移 + 一处动画目标位移全部乘 1.24，无旧 1em 位移残留
  assert.equal((html.match(/\* 1\.24\)\.toFixed\(2\)/g) || []).length, 4);
  assert.ok(!/translateY\(-\$\{(10 \+|pos\.fromPos|to\})/.test(html), '无未乘 1.24 的条带位移');
});
