// v7.3.1 手机竖屏定版 + 首页海报感（2026-12-26 用户四条）。
// 1 手机禁用横屏 2 竖屏 8 人间距收紧零遮挡 3 换座最短弧 4 首页海报感。
// 几何/逐帧真跑探针见 zhajinhua-design-review/v731/ 截图与回报数值；
// 本文件守源码口径与间隙算术，防级联回退。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(fs.readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
const block = html.slice(html.indexOf('v7.3.1 手机竖屏定版'));
const fn = html.slice(html.indexOf('function playSwapAnim'), html.indexOf('function playPendingSwapAnim'));

test('手机禁用横屏：粗指针矮屏遮罩「请竖屏游玩」，桌面窄窗/平板不误伤', () => {
  assert.match(block, /@media \(orientation:landscape\) and \(max-height:520px\) and \(max-width:1024px\) and \(pointer:coarse\)\{\s*\.rotate-lock\{ display:grid !important; \}/);
  assert.match(html, /<div class="rotate-lock" id="rotate-lock" role="alert">[\s\S]*?<h2>请竖屏游玩<\/h2>/);
  assert.match(html, /use href="#i-rotate"/); // 旋转图标
  assert.equal(manifest.orientation, 'portrait'); // PWA 装机锁竖屏（本就如此，守住）
});

test('竖屏 7-8 人间距收紧：舱高 104/112→96/100，间隙约 3.8+3 / 4+3px', () => {
  assert.match(block, /\.table\[data-seats="8"\] \.seat\{\s*height:96px; margin-top:-48px; --bet-bottom:35px; \}/);
  assert.match(block, /\.table\[data-seats="8"\] \.seat\.me\{\s*height:100px; margin-top:-50px; --bet-bottom:36px; \}/);
  // 间隙算术：他人牌高 28*1.4=39.2，药丸顶 = 96-35-18=43 → 间隙 3.8；药丸底 61，名牌顶 96-32=64 → 3
  assert.ok(Math.abs((96 - 35 - 18) - 39.2 - 3.8) < 0.01);
  assert.equal((96 - 32) - (96 - 35), 3);
  // 自己牌高 30*1.4=42，药丸顶 = 100-36-18=46 → 4；名牌顶 100-33=67，药丸底 64 → 3
  assert.equal((100 - 36 - 18) - 42, 4);
  assert.equal((100 - 33) - (100 - 36), 3);
  // 两侧座位外移 + 桌心收窄，名牌不压底池；≤6 人坐标不动
  assert.match(html, /8:\[\[50,84\.5\],\[13,73\.5\],\[13,48\.5\],\[16\.5,17\.5\],\[50,11\.5\],\[83\.5,17\.5\],\[87,48\.5\],\[87,73\.5\]\]/);
  assert.match(html, /6:\[\[50,81\],\[16\.5,63\.5\],\[21,24\],\[50,15\.5\],\[79,24\],\[83\.5,63\.5\]\]/);
  assert.match(block, /\.table\[data-seats="8"\] \.table-center\{\s*width:min\(36%,132px\); \}/);
});

test('320 档再收一档：舱 88/94、牌 25/28、名牌 30 高、桌心 100 宽', () => {
  assert.match(block, /@media \(max-width:340px\) and \(orientation:portrait\)/);
  assert.match(block, /\.table\[data-seats="8"\] \.seat\{\s*width:82px; height:88px; margin-left:-41px; margin-top:-44px; --bet-bottom:33px; \}/);
  assert.match(block, /\.table\[data-seats="8"\] \.seat\.me\{\s*width:112px; height:94px; margin-left:-56px; margin-top:-47px; --bet-bottom:34px; \}/);
  assert.match(block, /\.table\[data-seats="8"\] \.seat \.pcard\{ --w:25px; \}/);
  // 间隙：牌高 25*1.4=35，药丸顶 = 88-33-17=38 → 3；药丸底 55，名牌顶 88-30=58 → 3
  assert.equal((88 - 33 - 17) - 35, 3);
  assert.equal((88 - 30) - (88 - 33), 3);
});

test('换座最短弧：两步角差归一 (-π,π]，时长按实际格数 effK', () => {
  assert.match(fn, /while\(a1-p0\.a > Math\.PI\) a1 -= Math\.PI\*2;/);
  assert.match(fn, /while\(a2-a1 > Math\.PI\) a2 -= Math\.PI\*2;/);
  assert.match(fn, /while\(a2-a1 < -Math\.PI\) a2 \+= Math\.PI\*2;/);
  assert.ok(!fn.includes('while(a2 >= a1)')); // 旧恒逆时针已删
  assert.match(fn, /const effK = k \? Math\.min\(k, n-k\) : 0;/);
  assert.match(fn, /const dur2 = k \? Math\.min\(560, 300 \+ effK\*65\) : 0;/);
  // 两步逻辑保留 + 零闪烁口径保留
  assert.match(fn, /const disp1Of = it => \(\(it\.to - anchor\) % n \+ n\) % n;/);
  assert.match(html, /\.swap-ghost, \.swap-ghost \*\{ animation:none !important; transition:none !important; \}/);
  assert.match(fn, /Math\.min\(34, Math\.max\(0, now-lastNow\)\)/);
});

test('首页海报感：三牌+标题分档放大，按钮区不动', () => {
  assert.match(block, /#screen-home \.logo-cards\{ height:124px;/);
  assert.match(block, /#screen-home \.logo-cards \.pcard\{ --w:76px; \}/);
  assert.match(block, /#screen-home h1\.title\{ font-size:5\.4rem;/);
  assert.match(block, /@media \(max-width:640px\) and \(orientation:portrait\)\{\s*#screen-home \.logo-cards\{ height:112px;[^}]*\}\s*#screen-home \.logo-cards \.pcard\{ --w:68px; \}\s*#screen-home h1\.title\{ font-size:4\.4rem; \}/);
  assert.match(block, /@media \(max-width:640px\) and \(orientation:portrait\) and \(max-height:780px\)\{\s*#screen-home \.logo-cards\{ height:84px;[^}]*\}\s*#screen-home \.logo-cards \.pcard\{ --w:50px; \}\s*#screen-home h1\.title\{ font-size:3\.4rem; \}/);
  assert.ok(!/btn-start|home-alt-row|home-main-row/.test(block.split('4) 首页海报感')[1] || ''));
});

test('版本与协议：APP v7.3.3，PROTO 保持 v7.2.0', () => {
  assert.match(html, /const APP_VERSION = 'v7\.3\.3'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(html, /class="app-version">v7\.3\.3</);
});
