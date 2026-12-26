// v7.2.2 首页大按钮统一 + 呼吸感：同列宽/主次两档高/内胶囊同高/行距统一，
// 恢复面板与上方不再 0 间距贴死，回房卡关闭平滑收起。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const start = html.indexOf('v7.2.2 · 首页大按钮统一');
assert.ok(start > 0, '缺 v7.2.2 首页大按钮统一块');
const block = html.slice(start, html.indexOf('</style>', start));

const token = (name) => {
  const m = block.match(new RegExp(name + ':(\\d+)px'));
  assert.ok(m, '缺令牌 ' + name);
  return Number(m[1]);
};

test('令牌口径：列宽 380 / 主档 56（手机 54）/ 次档 48 / 内胶囊 40 / 行距 16（手机 14）/ 圆角 18', () => {
  assert.equal(token('--home-col'), 380);
  assert.equal(token('--home-main-h'), 56);
  assert.equal(token('--home-alt-h'), 48);
  assert.equal(token('--home-inner-h'), 44); // v7.2.7 胶囊实际放大，内元素 42→44
  assert.equal(token('--home-gap'), 16);
  assert.equal(token('--home-radius'), 18);
  assert.match(block, /@media \(max-width:640px\)\{\s*#screen-home\{ --home-main-h:54px; --home-gap:14px; \}/);
  // 阶梯关系：主档 > 次档 ≥44 触控 > 内胶囊，行距比旧 10/12 更透气
  assert.ok(token('--home-main-h') > token('--home-alt-h'));
  assert.ok(token('--home-alt-h') >= 44);
  assert.ok(token('--home-alt-h') > token('--home-inner-h'));
  assert.ok(token('--home-gap') > 12);
});

test('主档等宽等高：头像名片胶囊 / 单机对局 / 回到房间卡同列宽同高同圆角', () => {
  assert.match(block, /#screen-home \.home-main-row\{ max-width:var\(--home-col\); gap:var\(--home-gap\); \}/);
  assert.match(block, /\.home-main-row \.id-card\{\s*height:var\(--home-id-h\); min-height:var\(--home-id-h\);/); // v7.2.7 胶囊主档+4px
  assert.match(block, /\.home-main-row \.btn-start\{\s*height:var\(--home-main-h\); min-height:var\(--home-main-h\);\s*border-radius:var\(--home-radius\);/);
  assert.match(block, /#screen-home \.room-card\{\s*width:100%; max-width:var\(--home-col\); height:var\(--home-main-h\);\s*margin:var\(--home-gap\) auto 0;/);
  assert.match(block, /#screen-home \.room-card\{[^}]*border-radius:var\(--home-radius\)/);
});

test('内胶囊同高：编辑胶囊 / 头像 / 回房卡 × 都是 --home-inner-h', () => {
  assert.match(block, /\.id-card \.avatar\{\s*width:var\(--home-inner-h\); height:var\(--home-inner-h\);/);
  assert.match(block, /\.home-main-row \.id-edit\{\s*height:var\(--home-inner-h\); min-height:var\(--home-inner-h\); padding:0 16px;/);
  assert.match(block, /\.room-card \.rc-x\{\s*width:var\(--home-inner-h\); height:var\(--home-inner-h\);/);
});

test('次档等高 + 行距统一呼吸：三按钮与恢复/丢弃同高，每行之间同一个 --home-gap', () => {
  assert.match(block, /#screen-home \.home-alt-row\{\s*max-width:var\(--home-col\); margin-top:var\(--home-gap\); gap:var\(--home-gap\);/);
  assert.match(block, /\.home-alt-row \.btn\{\s*height:var\(--home-alt-h\); min-height:var\(--home-alt-h\);/);
  // 恢复面板：同列宽 + 与上方同行距（修 0 间距贴死根因），两按钮等宽等高
  assert.match(block, /#screen-home \.restore-panel\{\s*width:100%; max-width:var\(--home-col\);[^}]*margin:var\(--home-gap\) auto 0;/);
  assert.match(block, /\.restore-panel \.btn-row\{\s*display:grid; grid-template-columns:1fr 1fr; gap:12px;/);
  assert.match(block, /\.restore-panel \.btn-row \.btn\{\s*width:100%; height:var\(--home-alt-h\); min-height:var\(--home-alt-h\);/);
  // 提示行上下同行距、新手三步同列宽
  assert.match(block, /#screen-home \.home-start\{\s*max-width:var\(--home-col\); margin:var\(--home-gap\) auto 0;/);
  assert.match(block, /#screen-home \.start-hint\{ margin:0; \}/);
  assert.match(block, /details\.guide-mini\{\s*max-width:var\(--home-col\); margin-top:calc\(var\(--home-gap\) \+ 6px\);/);
});

test('出现淡入 + 关闭平滑收起（WAAPI），减弱动效直接清除，协议不变', () => {
  assert.match(block, /@keyframes home-card-in/);
  assert.match(block, /\.room-card\{[^}]*animation:home-card-in/);
  assert.match(block, /\.restore-panel\{[^}]*animation:home-card-in/);
  assert.match(block, /\.room-card\.closing\{\s*animation:none; overflow:hidden; pointer-events:none; min-height:0;/);
  assert.match(html, /card\.animate\(\[\s*\{ height:card\.offsetHeight \+ 'px'/);
  assert.match(html, /anim\.onfinish = done; anim\.oncancel = done;/);
  assert.match(html, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches/);
  assert.match(html, /const APP_VERSION = 'v7\.3\.2';/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/);
});
