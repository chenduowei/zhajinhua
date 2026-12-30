// v7.4.4 主屏幕 standalone 上下边缘根治（2026-12-26 用户实测：
// 添加到主屏幕后首页上边缘截断、牌桌下边缘过大且颜色截断）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：以安全区四变量 :root 现块为锚，至其后 modal 安全区规则止
const blockStart = html.indexOf('--sat:env(safe-area-inset-top,0px);');
const blockEnd = html.indexOf('.modal-mask{ padding-top:calc(14px', blockStart);
assert.ok(blockStart > 0 && blockEnd > blockStart, '缺安全区四变量块');
const block = html.slice(blockStart, blockEnd);

test('安全区四变量统一驱动（sat/sab/sal/sar）', () => {
  assert.match(block, /--sat:env\(safe-area-inset-top,0px\);/);
  assert.match(block, /--sab:env\(safe-area-inset-bottom,0px\);/);
  assert.match(block, /--sal:env\(safe-area-inset-left,0px\);/);
  assert.match(block, /--sar:env\(safe-area-inset-right,0px\);/);
});

test('首页/等候顶部加安全区不被灵动岛压、底部不全额叠加', () => {
  assert.match(block, /#screen-home,#screen-lobby\{\s*\n\s*height:100dvh; min-height:100dvh;\s*\n\s*padding-top:calc\(var\(--sat\) \+ 12px\);\s*\n\s*padding-bottom:calc\(var\(--sab\) \+ 14px\);/);
});

test('牌桌顶栏/操作坞安全区收束：坞底不再 7px+全额 inset 空带', () => {
  assert.match(block, /\.topbar\{\s*\n\s*padding-top:calc\(var\(--sat\) \+ 7px\);/);
  assert.match(block, /\.actionbar\{\s*\n\s*padding-bottom:calc\(8px \+ var\(--sab\) \* \.55\);/);
  assert.doesNotMatch(block, /padding-bottom:calc\(7px \+ env\(safe-area-inset-bottom\)\)/);
});

test('上下边缘颜色连续：屏渐变 100% 收束、坞底收束到 --bg-bottom', () => {
  assert.match(block, /#screen-game\{[\s\S]*?linear-gradient\(180deg,var\(--bg-top\),var\(--bg-bottom\) 100%\)/);
  assert.match(block, /\.actionbar\{[\s\S]*?var\(--bg-bottom\) 100%\)/);
  assert.match(block, /var\(--bg-top\) calc\(var\(--sat\) \+ 18px\)/);
  assert.match(block, /var\(--bg-bottom\) calc\(100% - var\(--sab\) - 18px\)/);
});

test('手机竖屏桌宽公式扣上下安全区，standalone 不挤操作区', () => {
  assert.match(block, /width:min\(94vw, calc\(\(100dvh - var\(--sat\) - var\(--sab\) - 196px\) \* \.7576\)\)/);
  assert.match(block, /width:min\(94vw, calc\(\(100dvh - var\(--sat\) - var\(--sab\) - 204px\) \* \.7937\)\)/);
});
