// v7.1.0 定版：呼吸感 / 零遮挡 / 零挤压
// 气泡锚手牌上方、昵称字号阶梯、胶囊再收一档——纯函数真跑 + CSS 预算真算。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：以胶囊收档首条现标识符为界
const block = html.slice(html.indexOf('--nm-base:12.4px; width:116px;'));
assert.ok(block.length > 500, '缺胶囊收档 CSS 块（v7.6.0 现标识符）');

function polishFns() {
  // v7.6.0 注释剥离：纯函数块以 rollNumValue → rollTextEm 现标识符为界
  const b = html.indexOf('function rollNumValue(text)');
  const e = html.indexOf('function rollTextEm(t)', b);
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(b, e), ctx);
  return vm.runInContext('({ bubblePlace, nameFontScale, nameLenCls })', ctx);
}

test('气泡锚手牌上方：下方三座（左下/自己/右下）全部 side=top 居中对齐', () => {
  const { bubblePlace } = polishFns();
  const vp = { width: 390, height: 844 };
  // 手机下方三座手牌锚点（实测坐标量级），障碍=邻座名牌+底池
  const obstacles = [
    { left: 130, right: 260, top: 330, bottom: 390 }, // 底池（v7.3.3 自己名牌在手牌下方、入障碍集不影响上方锚定）
  ];
  for (const cx of [70, 195, 320]) {
    const anchor = { left: cx - 45, right: cx + 45, top: 560, bottom: 610, width: 90, height: 50 };
    const pos = bubblePlace(anchor, { width: 64, height: 26 }, vp, obstacles);
    assert.equal(pos.side, 'top', `cx=${cx} 应锚上方`);
    assert.ok(Math.abs(pos.x + 32 - cx) <= 1, `cx=${cx} 横向居中对齐手牌`);
    assert.equal(pos.y + 26, anchor.top - 4, '气泡底边在手牌上沿之上 4px（v7.3.6 贴近）');
    assert.ok(pos.x >= 8 && pos.x + 64 <= 390 - 8, '零出屏');
  }
});

test('气泡锚手牌上方：顶部座位上方溢视口才 flip，贴边 shift 钳位', () => {
  const { bubblePlace } = polishFns();
  const top = bubblePlace(
    { left: 160, right: 230, top: 24, bottom: 70, width: 70, height: 46 },
    { width: 64, height: 26 }, { width: 390, height: 844 }, []);
  assert.ok(top.y + 26 <= 24 || top.x + 64 <= 160 || top.x >= 230, '不压顶部手牌（v7.3.3 同侧横移避让）');
  assert.ok(top.y >= 8 && top.y + 26 <= 844 - 8);
  // 左下贴边：仍 top，x 钳到 pad，箭头回指锚点
  const left = bubblePlace(
    { left: 8, right: 78, top: 560, bottom: 610, width: 70, height: 50 },
    { width: 120, height: 26 }, { width: 390, height: 844 }, []);
  assert.equal(left.side, 'top');
  assert.ok(left.x >= 8 && left.x + 120 <= 390 - 8, '贴边不溢出（v7.3.4 候选加密后横移避让）');
  assert.ok(left.arrowX >= 14 && left.arrowX <= 120 - 14);
});

test('昵称字号阶梯：短名放大长名收小，单调递减，类名映射', () => {
  const { nameFontScale, nameLenCls } = polishFns();
  const scales = [1, 2, 3, 4, 5, 6].map(nameFontScale);
  assert.deepEqual(scales, [1.22, 1.16, 1.09, 1.02, 0.95, 0.78]); // v7.1.1 同字号阶梯收窄
  for (let i = 1; i < scales.length; i++) assert.ok(scales[i] < scales[i - 1]);
  assert.equal(nameFontScale(0), 1.22);
  assert.equal(nameFontScale(9), 0.78);
  assert.equal(nameLenCls('阿稳'), 'nm nm-len2');
  assert.equal(nameLenCls('五字昵称啊'), 'nm nm-len5');
  assert.equal(nameLenCls('六个字昵称啊'), 'nm nm-len6');
  // CSS 阶梯与纯函数一致
  for (const [n, sc] of [[5, '0.95'], [6, '0.78']]) // v7.1.1 新阶梯见 ui-refine-v711
    assert.match(block, new RegExp(`\\.nm-len${n}\\{ --nm-scale:${sc.replace('.', '\\.')}; \\}`));
});

test('胶囊再收一档：解析各档宽度真算最坏预算（5字阶梯字号+12.3万+徽章）', () => {
  const { nameFontScale } = polishFns();
  // 每档 [胶囊宽, 内边距和, 头像, 间隙和, 徽章, --nm-base, 筹码字号]
  const tiers = [
    [116, 8, 24, 8, 17, 12.4, 11],     // 手机
    [142, 12, 30, 10, 19, 14.8, 12.5], // 桌面 641–1023
    [154, 12, 32, 12, 20, 16.2, 13.5], // ≥1024
    [164, 12, 34, 12, 21, 17.6, 14.5], // ≥1280
    [172, 13, 36, 14, 22, 18.2, 15],   // ≥1600
    [114, 8, 23, 8, 16, 12.4, 10.5],   // 矮屏
    [118, 8, 23, 8, 17, 13, 11],       // 横屏
  ];
  const widths = [...block.matchAll(/--nm-base:[\d.]+px; width:(\d+)px;/g)].map(m => +m[1]);
  assert.deepEqual(widths, [116, 142, 154, 164, 172, 118]);
  assert.match(block, /\.seat \.plate,\.seat\.me \.plate\{ width:114px; \}/); // 矮屏档
  for (const [w, pad, av, gap, badge, base, chFs] of tiers) {
    const textCol = w - pad - av - gap - badge;
    assert.ok(5 * base * nameFontScale(5) <= textCol, `${w} 档 5 字装进文字列 ${textCol}`);
    assert.ok(6 * base * nameFontScale(6) <= textCol, `${w} 档旧 6 字装进文字列 ${textCol}`);
    assert.ok(3.1 * chFs <= textCol, `${w} 档筹码 12.3万装进文字列`);
    // 短名放大不溢出：2 字大字号仍远小于文字列
    assert.ok(2 * base * nameFontScale(2) <= textCol);
  }
});

test('全面打磨接线：面板互斥、行动收浮层、toast 关闭钮热区、座位坐标微调', () => {
  // 顶栏面板互斥：开菜单收记录面板、开记录面板收菜单（v7.6.0 注释剥离，守接线）
  assert.match(html, /const lp = \$\('#log-panel'\); if\(lp\) lp\.classList\.remove\('open'\);/);
  assert.match(html, /if\(open\) closeGameMenu\(\);/);
  // 行动即收起聊天面板/互动托盘/顶栏菜单，浮层不遮桌
  assert.match(html, /const tray = \$\('#interact-tray'\); if\(tray\) tray\.hidden = true;/);
  assert.match(html, /const gm = \$\('#game-menu'\); if\(gm\) gm\.hidden = true;/);
  assert.match(block, /\.toast-item \.toast-x::after\{ content:""; position:absolute; inset:-8px; \}/);
  // 手机 8 人坐标：上排外移拉开与顶座胶囊间距
  assert.match(html, /8:\[\[50,84\.5\],\[13,75\],\[13,46\],\[16\.5,17\.5\],\[50,11\.5\],\[83\.5,17\.5\]/);
  // 横屏座位舱收高，自己胶囊不被操作坞裁切
  assert.match(block, /\.seat\.me\{ --bet-bottom:35px; height:104px; margin-top:-52px; \}/);
});
