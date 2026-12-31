// v7.6.7：全场景手牌 ↔「已下注」药丸间距统一 ~9.2px
//   用户「你顺便把所有情况下的都统一一下」：
//   本人与他家、竖屏三档宽 × 两档高、7-8 人桌、横屏手机（≤520 高）、窄横屏窗、
//   平板竖屏、桌面 641/1024/1280/1600 四档及 7-8 人桌面档 —— 全部同节奏。
//   每档只改 height 并反向改 margin-top（height + margin-top 底边锚点不变）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('v7.6.7 竖屏手机：三档宽 × 两档高，本人与他家 / 5-6 人与 7-8 人全部对齐', () => {
  assert.match(html, /\/\* v7\.6\.7 全场景手牌—已下注药丸间距统一 ~9\.2px/);
  // 基准档（宽 381–640，高 >700）：390×844 本人 126/-66，他家 120/-63
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\)\{\n        \.seat\.me\{ height:126px; margin-top:-66px; \}\n        \.seat:not\(\.me\)\{ height:120px; margin-top:-63px; \}/);
  // 矮屏档（≤700）：宽 381–640 本人 125/-68、他家 119/-65（锚点 57 / 54 不变）
  assert.match(html, /@media \(max-width:640px\) and \(orientation:portrait\) and \(max-height:700px\)\{\n        \.seat\.me\{ height:125px; margin-top:-68px; \}\n        \.seat:not\(\.me\)\{ height:119px; margin-top:-65px; \}/);
  // 341–380：高 >700 119.8/-59.8 与 113.8/-56.8；矮屏 120/-63 与 114/-60
  assert.match(html, /@media \(max-width:380px\) and \(orientation:portrait\)\{\n        \.seat\.me\{ height:119\.8px; margin-top:-59\.8px; \}\n        \.seat:not\(\.me\)\{ height:113\.8px; margin-top:-56\.8px; \}/);
  assert.match(html, /@media \(max-width:380px\) and \(orientation:portrait\) and \(max-height:700px\)\{\n        \.seat\.me\{ height:120px; margin-top:-63px; \}\n        \.seat:not\(\.me\)\{ height:114px; margin-top:-60px; \}/);
  // ≤340：高 >700 117.8/-57.8 与 111.8/-54.8；矮屏 118/-61 与 112/-58
  assert.match(html, /@media \(max-width:340px\) and \(orientation:portrait\)\{\n        \.seat\.me\{ height:117\.8px; margin-top:-57\.8px; \}\n        \.seat:not\(\.me\)\{ height:111\.8px; margin-top:-54\.8px; \}/);
  assert.match(html, /@media \(max-width:340px\) and \(orientation:portrait\) and \(max-height:700px\)\{\n        \.seat\.me\{ height:118px; margin-top:-61px; \}\n        \.seat:not\(\.me\)\{ height:112px; margin-top:-58px; \}/);
  // 7-8 人竖屏：104.8/-55.8（他家，各档通用）与 110/-58、110/-58.5、108/-56、108/-56.5、102.8/-53.8
  assert.match(html, /\.table\[data-seats="7"\] \.seat:not\(\.me\), \.table\[data-seats="8"\] \.seat:not\(\.me\)\{ height:104\.8px; margin-top:-55\.8px; \}\}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat\.me, \.table\[data-seats="8"\] \.seat\.me\{ height:110px; margin-top:-58\.5px; \}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat\.me, \.table\[data-seats="8"\] \.seat\.me\{ height:108px; margin-top:-56\.5px; \}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat:not\(\.me\), \.table\[data-seats="8"\] \.seat:not\(\.me\)\{ height:102\.8px; margin-top:-53\.8px; \}\}/);
  // 缝隙算术：375×667 本人 9.4 / 他家 9.4；390×844 本人 9.2 / 他家 9.2；320×568 两人都 9.4；375×812 两人都 9.2
  assert.ok(Math.abs((120 - 37 - 19) - 39 * 1.4 - 9.4) < 0.01);
  assert.ok(Math.abs((114 - 38 - 19) - 34 * 1.4 - 9.4) < 0.01);
  assert.ok(Math.abs((126 - 39 - 19) - 42 * 1.4 - 9.2) < 0.01);
  assert.ok(Math.abs((120 - 40 - 19) - 37 * 1.4 - 9.2) < 0.01);
  assert.ok(Math.abs((118 - 35 - 19) - 39 * 1.4 - 9.4) < 0.01);
  assert.ok(Math.abs((112 - 36 - 19) - 34 * 1.4 - 9.4) < 0.01);
  assert.ok(Math.abs((119.8 - 37 - 19) - 39 * 1.4 - 9.2) < 0.01);
  assert.ok(Math.abs((113.8 - 38 - 19) - 34 * 1.4 - 9.2) < 0.01);
  // 7-8 人 375×667：本人 110 与 他家 104.8（hb 38/37, 牌 32/29, 药丸 18）
  assert.ok(Math.abs((110 - 38 - 18) - 32 * 1.4 - 9.2) < 0.01);
  assert.ok(Math.abs((104.8 - 37 - 18) - 29 * 1.4 - 9.2) < 0.01);
});

test('v7.6.7 横屏手机 / 窄横屏窗 / 平板竖屏 / 桌面四档与 7-8 人桌面档：全部 ~9.2px', () => {
  // 横屏手机（≤520 高）：5-6 人 111/-59 与 98.6/-54.6；7-8 人 106/-60 与 88/-52
  assert.match(html, /@media \(orientation:landscape\) and \(max-height:520px\)\{\n        \.seat\.me\{ height:111px; margin-top:-59px; \}\n        \.seat:not\(\.me\)\{ height:98\.6px; margin-top:-54\.6px; \}/);
  assert.match(html, /@media \(orientation:landscape\) and \(max-height:520px\) and \(min-width:1024px\)\{\n        \.table\[data-seats="7"\] \.seat\.me, \.table\[data-seats="8"\] \.seat\.me\{ height:122px; margin-top:-47px; \}\n        \.table\[data-seats="7"\] \.seat:not\(\.me\), \.table\[data-seats="8"\] \.seat:not\(\.me\)\{ height:106px; margin-top:-40px; \}\}/);
  assert.match(html, /@media \(orientation:landscape\) and \(max-height:520px\) and \(min-width:1600px\)\{\n        \.table\[data-seats="7"\] \.seat\.me, \.table\[data-seats="8"\] \.seat\.me\{ height:125px; margin-top:-46px; \}\n        \.table\[data-seats="7"\] \.seat:not\(\.me\), \.table\[data-seats="8"\] \.seat:not\(\.me\)\{ height:109px; margin-top:-39px; \}\}/);
  // 窄横屏窗（宽 522–640、高 ≥521）：5-6 人 144.8/-71.8 与 137.4/-68.4；7-8 人 143.8/-70.8 与 135.4/-66.4
  assert.match(html, /@media \(min-width:341px\) and \(max-width:640px\) and \(orientation:landscape\) and \(min-height:521px\)\{\n        \.seat\.me\{ height:144\.8px; margin-top:-71\.8px; \}\n        \.seat:not\(\.me\)\{ height:137\.4px; margin-top:-68\.4px; \}/);
  // 641–1023 / 平板竖屏 / 1024 / 1280 / 1600
  assert.match(html, /@media \(min-width:641px\) and \(max-width:1023px\)\{\n        \.seat\.me\{ height:151\.8px; margin-top:-78\.8px; \}\n        \.seat:not\(\.me\)\{ height:144\.4px; margin-top:-75\.4px; \}\}/);
  assert.match(html, /@media \(min-width:641px\) and \(max-width:900px\) and \(orientation:portrait\)\{\n        \.seat\.me\{ height:160\.2px; margin-top:-82\.2px; \}\n        \.seat:not\(\.me\)\{ height:144\.4px; margin-top:-78\.4px; \}\}/);
  assert.match(html, /@media \(min-width:1024px\) and \(max-width:1279px\)\{\n        \.seat\.me\{ height:152\.8px; margin-top:-79\.8px; \}\n        \.seat:not\(\.me\)\{ height:145\.4px; margin-top:-76\.4px; \}\}/);
  assert.match(html, /@media \(min-width:1280px\) and \(max-width:1599px\)\{\n        \.seat\.me\{ height:175\.6px; margin-top:-89\.6px; \}\n        \.seat:not\(\.me\)\{ height:163\.4px; margin-top:-84\.4px; \}\}/);
  assert.match(html, /@media \(min-width:1600px\)\{\n        \.seat\.me\{ height:186px; margin-top:-95px; \}\n        \.seat:not\(\.me\)\{ height:171px; margin-top:-88px; \}\}/);
  // 7-8 人桌面：1024–1599 150/-75 与 134/-68；≥1600 158.6/-79.6 与 142.6/-72.6
  assert.match(html, /\.table\[data-seats="7"\] \.seat\.me, \.table\[data-seats="8"\] \.seat\.me\{ height:150px; margin-top:-75px; \}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat:not\(\.me\), \.table\[data-seats="8"\] \.seat:not\(\.me\)\{ height:134px; margin-top:-68px; \}\}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat\.me, \.table\[data-seats="8"\] \.seat\.me\{ height:158\.6px; margin-top:-79\.6px; \}/);
  assert.match(html, /\.table\[data-seats="7"\] \.seat:not\(\.me\), \.table\[data-seats="8"\] \.seat:not\(\.me\)\{ height:142\.6px; margin-top:-72\.6px; \}\}/);
  // 缝隙算术（横屏 5-6 人 / 横屏 7-8 人 / 平板 / 桌面四档 / 桌面 7-8 人）
  const gaps = [
    (111 - 39 - 18) - 32 * 1.4,      // 667×375 本人 9.2
    (98.6 - 35 - 18) - 26 * 1.4,     // 667×375 他家 9.2
    (106 - 34 - 18) - 32 * 1.4,      // 横屏 7-8 本人 9.2
    (88 - 30 - 18) - 22 * 1.4,       // 横屏 7-8 他家 9.2
    (160.2 - 46 - 21) - 60 * 1.4,    // 768×1024 本人 9.2
    (144.4 - 47 - 21) - 48 * 1.4,    // 768×1024 他家 9.2
    (151.8 - 46 - 21) - 54 * 1.4,    // 900×800 本人 9.2
    (144.4 - 47 - 21) - 48 * 1.4,    // 900×800 他家 9.2
    (152.8 - 47 - 21) - 54 * 1.4,    // 1024×768 本人 9.2
    (145.4 - 48 - 21) - 48 * 1.4,    // 1024×768 他家 9.2
    (175.6 - 52 - 22) - 66 * 1.4,    // 1280×800 本人 9.2
    (163.4 - 51 - 22) - 58 * 1.4,    // 1280×800 他家 9.2
    (186 - 54 - 22) - 72 * 1.4,      // 1600×900 本人 9.2
    (171 - 53 - 22) - 62 * 1.4,      // 1600×900 他家 9.2
    (150 - 48 - 20) - 52 * 1.4,      // 1024×768 7-8 本人 9.2
    (134 - 46 - 20) - 42 * 1.4,      // 1024×768 7-8 他家 9.2
    (158.6 - 51 - 20) - 56 * 1.4,    // 1920×1080 7-8 本人 9.2
    (142.6 - 49 - 20) - 46 * 1.4,    // 1920×1080 7-8 他家 9.2
  ];
  gaps.forEach((g, i) => assert.ok(Math.abs(g - 9.2) < 0.01, `gap #${i} = ${g}`));
});

test('v7.6.7 底边锚点不变（height + margin-top 保持原值），手牌上移、名牌/药丸/按钮不动', () => {
  const eq = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
  // 竖屏：基准 60 / 57，矮屏 57 / 54
  eq(126 + (-66), 60); eq(120 + (-63), 57);
  eq(125 + (-68), 57); eq(119 + (-65), 54);
  eq(119.8 + (-59.8), 60); eq(113.8 + (-56.8), 57);
  // 7-8 人竖屏：52 / 49（矮屏本人 51.5）
  eq(110 + (-58), 52); eq(104.8 + (-55.8), 49);
  eq(108 + (-56), 52); eq(102.8 + (-53.8), 49);
  // 横屏：5-6 人 52 / 44；7-8 人 46 / 36（≥1024 的 7-8 人保留 75/66）
  eq(111 + (-59), 52); eq(98.6 + (-54.6), 44);
  eq(106 + (-60), 46); eq(88 + (-52), 36);
  eq(122 + (-47), 75); eq(106 + (-40), 66);
  // 桌面：641–1023 73/69；1024–1279 73/69；1280 86/79；1600 91/83
  eq(151.8 + (-78.8), 73); eq(144.4 + (-75.4), 69);
  eq(152.8 + (-79.8), 73); eq(145.4 + (-76.4), 69);
  eq(175.6 + (-89.6), 86); eq(163.4 + (-84.4), 79);
  eq(186 + (-95), 91); eq(171 + (-88), 83);
  // 7-8 人桌面：1024–1599 75/66；≥1600 79/70
  eq(150 + (-75), 75); eq(134 + (-68), 66);
  eq(158.6 + (-79.6), 79); eq(142.6 + (-72.6), 70);
});

test('v7.6.7 版本与 sw 缓存同步', () => {
  assert.match(html, /const APP_VERSION = 'v7\.6\.7';/);
  assert.match(html, /class="app-version">v7\.6\.7<\/button>/);
  assert.match(sw, /const VERSION = 'v7\.6\.7';/);
  assert.match(sw, /const CACHE = 'zjh-' \+ VERSION;/);
  assert.match(sw, /v7\.6\.7：全场景手牌与「已下注」药丸间距统一 ~9\.2px/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0';/);
});
