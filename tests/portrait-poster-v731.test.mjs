// v7.3.1 手机竖屏定版 + 首页海报感（2026-12-26 用户四条）。
// 1 手机禁用横屏 2 竖屏 8 人间距收紧零遮挡 3 换座最短弧 4 首页海报感。
// 几何/逐帧真跑探针见 zhajinhua-design-review/v731/ 截图与回报数值；
// 本文件守源码口径与间隙算术，防级联回退。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(fs.readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
// v7.6.0 注释剥离：以现行横屏锁标识符为锚；其后含历次覆盖，断言取最终级联值
const block = html.slice(html.indexOf('@media (orientation:landscape) and (max-height:520px) and (max-width:1024px) and (pointer:coarse)'));
const fn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));

test('手机禁用横屏：粗指针矮屏遮罩「请竖屏游玩」，桌面窄窗/平板不误伤', () => {
  assert.match(block, /@media \(orientation:landscape\) and \(max-height:520px\) and \(max-width:1024px\) and \(pointer:coarse\)\{\s*\.rotate-lock\{ display:grid !important; \}/);
  assert.match(html, /<div class="rotate-lock" id="rotate-lock" role="alert">[\s\S]*?<h2>请竖屏游玩<\/h2>/);
  assert.match(html, /use href="#i-rotate"/); // 旋转图标
  assert.equal(manifest.orientation, 'portrait'); // PWA 装机锁竖屏（本就如此，守住）
});

test('竖屏 7-8 人间距：现行舱高 98/104、牌 29/32、bet-bottom 37/38，间隙为正', () => {
  // 最终级联（历次覆盖后）：舱高 98/104 在竖屏块末段，--bet-bottom 37/38 为其后末次覆盖
  assert.match(block, /@media \(max-width:640px\) and \(orientation:portrait\)\{\s*\.seat\{ height:114px; margin-top:-57px; \}\s*\.seat\.me\{ height:120px; margin-top:-60px; \}\s*\.table\[data-seats="7"\] \.seat,\.table\[data-seats="8"\] \.seat\{\s*height:98px; margin-top:-49px; \}\s*\.table\[data-seats="7"\] \.seat\.me,\.table\[data-seats="8"\] \.seat\.me\{\s*height:104px; margin-top:-52px; \}\}/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat \.pcard,\.table\[data-seats="8"\] \.seat \.pcard\{ --w:29px; \}/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat\.me \.pcard,\.table\[data-seats="8"\] \.seat\.me \.pcard\{ --w:32px; \}/);
  // --bet-bottom 末次覆盖在其后：同选择器最后出现值即现值
  const betTail = block.slice(block.lastIndexOf('.table[data-seats="7"] .seat,.table[data-seats="8"] .seat{ --bet-bottom:'));
  assert.match(betTail, /^\.table\[data-seats="7"\] \.seat,\.table\[data-seats="8"\] \.seat\{ --bet-bottom:36px; \}/); // 340 档末次（见下）
  assert.match(block, /@media \(max-width:640px\) and \(orientation:portrait\)\{\s*\.seat\{ --bet-bottom:40px; \}\s*\.seat\.me\{ --bet-bottom:39px; \}\s*\.table\[data-seats="7"\] \.seat,\.table\[data-seats="8"\] \.seat\{ --bet-bottom:37px; \}\s*\.table\[data-seats="7"\] \.seat\.me,\.table\[data-seats="8"\] \.seat\.me\{ --bet-bottom:38px; \}\}/);
  // 间隙算术：他人牌高 29*1.4=40.6，药丸(18)顶 = 98-37-18=43 → 间隙 2.4；药丸底 61，名牌(32)顶 98-32=66 → 5
  assert.ok(Math.abs((98 - 37 - 18) - 40.6 - 2.4) < 0.01);
  assert.equal((98 - 32) - (98 - 37), 5);
  // 自己牌高 32*1.4=44.8，药丸顶 = 104-38-18=48 → 3.2；名牌(33)顶 104-33=71，药丸底 66 → 5
  assert.ok(Math.abs((104 - 38 - 18) - 44.8 - 3.2) < 0.01);
  assert.equal((104 - 33) - (104 - 38), 5);
  // 两侧座位外移 + 桌心收窄，名牌不压底池；≤6 人坐标不动
  assert.match(html, /8:\[\[50,84\.5\],\[13,75\],\[13,46\],\[16\.5,17\.5\],\[50,11\.5\],\[83\.5,17\.5\],\[87,46\],\[87,75\]\]/);
  assert.match(html, /6:\[\[50,84\],\[15,61\.5\],\[18,24\],\[50,15\.5\],\[82,24\],\[85,61\.5\]\]/);
  assert.match(block, /\.table\[data-seats="7"\] \.table-center,\.table\[data-seats="8"\] \.table-center\{\s*width:min\(36%,132px\); \}/);
});

test('320 档：舱宽 82/112、名牌 30/31 高、桌心 94 宽，舱高/牌宽随竖屏末次覆盖', () => {
  assert.match(block, /@media \(max-width:340px\) and \(orientation:portrait\)/);
  // 340 档末次舱宽（高被其后竖屏 98/104 覆盖，见上；宽无后续覆盖）
  assert.match(block, /\.table\[data-seats="7"\] \.seat,\.table\[data-seats="8"\] \.seat\{\s*width:82px; height:86px; margin-left:-41px; margin-top:-43px; --bet-bottom:32px; \}/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat\.me,\.table\[data-seats="8"\] \.seat\.me\{\s*width:112px; height:92px; margin-left:-56px; margin-top:-46px; --bet-bottom:33px; \}/);
  // 名牌/药丸 340 档值无后续同选择器覆盖
  assert.match(block, /\.table\[data-seats="7"\] \.seat \.plate,\.table\[data-seats="8"\] \.seat \.plate,\s*\.table\[data-seats="7"\] \.seat\.me \.plate,\.table\[data-seats="8"\] \.seat\.me \.plate\{\s*height:30px; --nm-base:9\.8px; \}/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat\.me \.plate,\.table\[data-seats="8"\] \.seat\.me \.plate\{ height:31px; \}/);
  assert.match(block, /\.table\[data-seats="7"\] \.seat \.bet-pill,\.table\[data-seats="8"\] \.seat \.bet-pill\{ height:17px; font-size:10\.5px; \}/);
  assert.match(block, /\.table\[data-seats="7"\] \.table-center,\.table\[data-seats="8"\] \.table-center\{\s*width:min\(32%,94px\); \}/);
  // --bet-bottom 340 档末次覆盖 36/37
  assert.match(block, /@media \(max-width:340px\) and \(orientation:portrait\)\{\s*\.seat\{ --bet-bottom:36px; \}\s*\.seat\.me\{ --bet-bottom:35px; \}\s*\.table\[data-seats="7"\] \.seat,\.table\[data-seats="8"\] \.seat\{ --bet-bottom:36px; \}\s*\.table\[data-seats="7"\] \.seat\.me,\.table\[data-seats="8"\] \.seat\.me\{ --bet-bottom:37px; \}\}/);
  // 间隙（现行有效值：舱 98/104、牌 29/32、药丸 17、名牌 30/31、bet-bottom 36/37）：
  // 他人药丸顶 = 98-36-17=45，牌高 40.6 → 4.4；药丸底 62，名牌顶 68 → 6
  assert.ok(Math.abs((98 - 36 - 17) - 40.6 - 4.4) < 0.01);
  assert.equal((98 - 30) - (98 - 36), 6);
  // 自己药丸顶 = 104-37-17=50，牌高 44.8 → 5.2；药丸底 67，名牌顶 73 → 6
  assert.ok(Math.abs((104 - 37 - 17) - 44.8 - 5.2) < 0.01);
  assert.equal((104 - 31) - (104 - 37), 6);
});

test('换座最短弧（v7.8.12 单段）：角差归一 (-π,π]，180° 统一顺时针，时长按最大角行程', () => {
  assert.match(fn, /const wrapDelta = d => \{/);
  assert.match(fn, /if\(Math\.abs\(Math\.abs\(d\) - Math\.PI\) < 1e-6\) return Math\.PI;/);
  assert.match(fn, /const delta = wrapDelta\(p2\.a - p0\.a\);/);
  assert.match(fn, /const maxDeg = Math\.max\(\.\.\.flights\.map\(f=>Math\.abs\(deg\(f\.delta\)\)\)\);/);
  assert.ok(!fn.includes('step1Dur') && !fn.includes('step2Dur'), '旧两步已收成单段旋转');
  assert.ok(!fn.includes('while(a2 >= a1)')); // 旧恒逆时针已删
  // 零闪烁口径保留
  assert.match(html, /\.swap-ghost, \.swap-ghost \*\{ animation:none !important; transition:none !important; \}/);
  assert.match(fn, /ghost\.animate\(frames/);
});

test('首页海报感：三牌+标题现行分档（144/88/6rem、竖屏130/78/4.9、矮屏98/58/3.9），按钮区不动', () => {
  // 最终级联：min-height:521 基准档 + 竖屏两档（历次放大后现值）
  const poster = block.slice(block.indexOf('@media (min-height:521px){'), block.indexOf('#modal-mask .modal'));
  assert.match(poster, /@media \(min-height:521px\)\{\s*#screen-home \.logo-cards\{ height:144px; margin-top:16px; margin-bottom:20px; \}\s*#screen-home \.logo-cards \.pcard\{ --w:88px; \}\s*#screen-home h1\.title\{ font-size:6rem;/);
  assert.match(poster, /@media \(max-width:640px\) and \(orientation:portrait\)\{\s*#screen-home \.logo-cards\{ height:130px; margin-top:12px; margin-bottom:18px; \}\s*#screen-home \.logo-cards \.pcard\{ --w:78px; \}\s*#screen-home h1\.title\{ font-size:4\.9rem; \}/);
  assert.match(poster, /@media \(max-width:640px\) and \(orientation:portrait\) and \(max-height:780px\)\{\s*#screen-home \.logo-cards\{ height:98px; margin-top:8px; margin-bottom:14px; \}\s*#screen-home \.logo-cards \.pcard\{ --w:58px; \}\s*#screen-home h1\.title\{ font-size:3\.9rem; \}/);
  assert.ok(poster.length > 200 && !/btn-start|home-alt-row|home-main-row/.test(poster), '海报档不碰按钮区');
});

test('版本与协议：APP v7.8.12，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.8\.12'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(html, /class="app-version">v7\.8\.12</);
});
