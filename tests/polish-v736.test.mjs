// v7.3.6 九条打磨（2026-12-26 用户实测）：气泡贴手牌/加注圆角对称/
// 换座平滑克制零缩放/互动闪烁/比牌零位移/toast 降噪/结算条去黑/
// 互动面板严丝合缝/菜单图标查重。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：锚点改现 CSS 规则（加注圆角层）
const block = html.slice(html.indexOf('.raise-row{ overflow:hidden; border-radius:14px; }'));
const swapFn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));
function polishFns() {
  const b = html.indexOf('function toastStackLayout(count, expanded)');
  const e = html.indexOf('function nameFontScale(len)', b);
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(html.slice(b, e), ctx);
  return vm.runInContext('({ bubblePlace, toastStackLayout, toastMergeKey })', ctx);
}

test('气泡贴手牌：与邻座名牌擦边 2px 只下贴微调，不横移远离', () => {
  const { bubblePlace } = polishFns();
  // 桌面下排座实测量级：气泡居中位底边与上方邻座名牌擦边
  const anchor = { left: 187, right: 293, top: 427, bottom: 490, width: 106, height: 63 };
  const size = { width: 92, height: 24 };
  const obs = [{ left: 150, right: 260, top: 360, bottom: 402 }]; // 名牌底边探入气泡居中位 3px（含安全边）
  const pos = bubblePlace(anchor, size, { width: 1280, height: 800 }, obs);
  assert.equal(pos.side, 'top');
  assert.ok(Math.abs(pos.x + size.width / 2 - 240) <= 14, '横向仍贴手牌中心，不再横移 118px');
  assert.ok(anchor.top - (pos.y + size.height) >= 0 && anchor.top - (pos.y + size.height) <= 4,
    '底边距手牌上沿 0-4px');
  const ov = Math.max(0, Math.min(pos.x + size.width, obs[0].right) - Math.max(pos.x, obs[0].left))
    * Math.max(0, Math.min(pos.y + size.height, obs[0].bottom) - Math.max(pos.y, obs[0].top));
  assert.equal(ov, 0, '零遮挡名牌');
});

test('气泡贴手牌：无障碍 gap=4 居中；深压障碍仍避让零重叠', () => {
  const { bubblePlace } = polishFns();
  const top = bubblePlace({ left: 180, right: 220, top: 300, bottom: 340, width: 40, height: 40 },
    { width: 100, height: 30 }, { width: 390, height: 844 }, []);
  assert.equal(top.side, 'top'); assert.equal(top.x, 150); assert.equal(top.y, 266);
  const obs = [{ left: 120, right: 280, top: 250, bottom: 295 },
               { left: 150, right: 250, top: 352, bottom: 384 }];
  const pos = bubblePlace({ left: 180, right: 220, top: 300, bottom: 340, width: 40, height: 40 },
    { width: 100, height: 30 }, { width: 390, height: 844 }, obs);
  const ov = obs.reduce((s, r) => s + Math.max(0, Math.min(pos.x + 100, r.right) - Math.max(pos.x, r.left))
    * Math.max(0, Math.min(pos.y + 30, r.bottom) - Math.max(pos.y, r.top)), 0);
  assert.equal(ov, 0);
  assert.match(html, /height:bub\.offsetHeight/); // 按实高落位，不再 min28 顶离
});

test('加注圆角对称：按可见钮打 rc-first/rc-last，末档隐藏右角仍圆', () => {
  assert.match(html, /vis\[0\]\.classList\.add\('rc-first'\); vis\[vis\.length-1\]\.classList\.add\('rc-last'\)/);
  assert.match(block, /\.raise-row > \.raise-chip\.rc-first\{ border-radius:14px 0 0 14px; \}/);
  assert.match(block, /\.raise-row > \.raise-chip\.rc-last\{ border-radius:0 14px 14px 0; \}/);
  assert.match(block, /\.raise-row\{ overflow:hidden; border-radius:14px; \}/);
});

test('换座平滑克制零缩放：scale 恒1、去错峰、单段最短弧降速、淡化140', () => {
  assert.match(swapFn, /translate3d/);
  assert.doesNotMatch(swapFn, /midSc|endSc/);
  assert.doesNotMatch(swapFn, /delay/); // 不错峰
  assert.match(swapFn, /const pol = r =>/); // 椭圆弧
  assert.match(swapFn, /const wrapDelta = d =>/); // v7.8.13 单段最短弧（旧径向让行已删）
  assert.match(swapFn, /const fadeMs = 140,/);
  assert.match(swapFn, /const moveDur = maxDeg > 1/);
  assert.match(swapFn, /ghost\.animate\(frames/);
  assert.match(html, /Game\.swapRevealSet\.has\(seatIdx\)/); // 淡化抗重渲染
  assert.match(block, /\.swap-ghost \.plate,\.swap-ghost \.bubble\{\s*backdrop-filter:none !important;/);
});

test('互动气泡零闪烁：no-anim 压过 placed 入场、同槽无延迟空窗', () => {
  assert.match(block, /\.seat \.bubble\.no-anim\.placed[\s\S]*?animation:none !important;/);
  assert.match(block, /\.seat \.bubble\.swap-in\{ animation-delay:0s; \}/);
  assert.match(block, /@keyframes slot-pop-in\{\s*\n\s*0%\{ opacity:0; translate:0 4px; scale:\.84; \}/);
  assert.match(block, /@keyframes slot-tuck-out\{\s*\n\s*from\{ opacity:1; translate:0 0; scale:1; \}/);
});

test('比牌零位移：可比座位不再整座上抬，只亮名牌', () => {
  assert.match(block, /\.seat\.cmp-eligible\{ transform:none; transition:none; \}/);
  assert.match(block, /\.seat\.cmp-eligible \.plate\{/);
});

test('toast 降噪：折叠露2条、同类合并、总量3、时长收敛、弱动效', () => {
  const { toastStackLayout, toastMergeKey } = polishFns();
  assert.equal(toastStackLayout(5, false).filter(l => l.visible).length, 2);
  assert.equal(toastMergeKey('阿稳 加入了牌桌'), toastMergeKey('小满 加入了房间'));
  assert.equal(toastMergeKey('阿稳 已掉线，10 秒内重连可继续'), toastMergeKey('小满 离开了'));
  assert.notEqual(toastMergeKey('发言太快了，歇一下再发'), toastMergeKey('表情已发送'));
  assert.match(html, /while\(ToastStack\.items\.length > 3\)/);
  assert.match(html, /const dur = Math\.min\(ms \|\| 2200, 3200\);/);
  assert.match(block, /animation:toast-in-top \.24s var\(--ease-io\) both;/);
});

test('结算条去黑底：主题渐变+金色柔光+金线，无 rgba(2,10,6,.9) 黑底', () => {
  const strip = block.slice(block.indexOf('.result-strip{'));
  assert.match(strip, /radial-gradient\(120% 190% at 50% -60%, rgba\(246,227,174,\.20\)/);
  assert.match(strip, /color-mix\(in srgb, var\(--panel\) 88%, white 7%\)/);
  assert.doesNotMatch(strip.slice(0, strip.indexOf('.interact-tray{')), /rgba\(2,10,6/);
});

test('互动面板严丝合缝（v7.3.7 已恢复原悬浮托盘，见 polish-v737）', () => {
  assert.ok(!html.slice(html.indexOf('</style>')).includes('syncInteractTray'));
});

test('菜单图标查重：仅入座/牌背同 i-cards 一对，其余互不重复且语义贴切', () => {
  const menu = html.slice(html.indexOf('id="game-menu"'), html.indexOf('id="btn-exit"') + 400);
  const rows = [...menu.matchAll(/class="gm-row[^"]*" id="(btn-[^"]+)"[\s\S]*?(?:<use href="#(i-[^"]+)"\/>|class="ic snd-ic")/g)]
    .map(m => [m[1], m[2] || 'i-sound-inline']);
  assert.ok(rows.length >= 11, '菜单项齐全：' + rows.length);
  const icons = rows.map(r => r[1]);
  // 现形态（v7.6.0）：仅「申请入座/牌背」同用 i-cards 一对，其余图标互不重复（红线不放宽到新重复）
  const dup = icons.filter((v, i) => icons.indexOf(v) !== i);
  assert.deepEqual(dup, ['i-cards'], '仅已知一对同图标：' + JSON.stringify(rows));
  assert.equal(rows.find(r => r[0] === 'btn-spec-join')[1], 'i-cards');
  assert.equal(rows.find(r => r[0] === 'btn-cardback-menu')[1], 'i-cards');
  const byId = Object.fromEntries(rows);
  assert.equal(byId['btn-to-spec'], 'i-eye');      // 转观战=眼睛
  assert.equal(byId['btn-theme-menu'], 'i-palette'); // 主题=调色盘
  assert.equal(byId['btn-haptics-menu'], 'i-vibrate'); // 震动=振动波
  assert.equal(byId['btn-kick'], 'i-user-x');      // 踢出=人形×
  assert.equal(byId['btn-settle'], 'i-flag');      // 结束=旗帜
  assert.equal(byId['btn-exit'], 'i-door');        // 离开=门
  for (const id of ['i-palette', 'i-vibrate', 'i-flag', 'i-user-x'])
    assert.match(html, new RegExp(`<symbol id="${id}" viewBox="0 0 24 24">`));
});

test('版本与协议：APP v7.8.13，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.13'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
});

test('v7.3.6 倒计时环绕名牌胶囊：头像无环、自己金线让位', () => {
  assert.ok(!html.includes('class="timer-ring'), '头像光环 SVG 已去掉');
  assert.ok(html.includes("const ringCls = isTurn"), '回合座位 plate 打 turn-ring');
  assert.ok(/\.seat \.plate\.turn-ring::after\{[^}]*inset:-3px/.test(html), '细环贴胶囊外沿');
  assert.ok(html.includes('conic-gradient(from -90deg'), '环从顶部走进度');
  assert.ok(/\.seat\.me \.plate\.turn-ring\{ border-color:transparent;/.test(html), '自己回合金线让位');
  assert.ok(html.includes("plate.style.setProperty('--turn-pct'"), '轻量 tick 原地改变量');
});

test('v7.3.6 结算顶部手牌与明细手牌严格同尺寸', () => {
  assert.ok(/\.modal \.win-cards \.pcard\{ --w:33px; \}/.test(html));
  assert.ok(/\.sd-cards \.pcard\{ --w:33px; \}/.test(html));
  assert.ok(!/@media \(max-width:380px\)\{\s*\.modal \.win-cards/.test(html), '顶牌不再单独收小');
  // 结算迷你牌角标点数↔花色略增呼吸感（仅限结算弹窗）
  assert.match(html, /#modal-mask \.pcard \.corner > \.st\{ margin-top:calc\(var\(--w\)\*\.05\); \}/);
});
