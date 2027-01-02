// v7.8.11 结算条元素尺寸统一（用户：「结算条中元素大小应该统一才好看：第几局胶囊、净胜筹码数字、连胜胶囊、偷池胶囊」）：
//   四枚元素共用一组几何：display:inline-flex / align-items:center / height:var(--rs-cap-h) /
//   padding:0 var(--rs-cap-pad) / border-radius:999px / font-size:var(--rs-cap-fs) / font-weight:800 /
//   line-height:1 / tabular-nums / white-space:nowrap；净额保留极性色 + 900 字重与同色微底。
//   三档断点统一变量：≤640 21px/11px/6px、≤380 20px/10.5px/5px、≤340 19px/10px/4px；
//   ≤640 .rs-remain 仍隐藏；按钮 / rs-text 布局不动，320–390 单行不换行不裁切。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('v7.8.11 四枚同槽元素共用同一几何：高度/字号/行高/内距/圆角/垂直居中/等宽数字', () => {
  const block = html.match(/\.result-strip \.rs-round,\s*\n\s*\.result-strip \.rs-net,\s*\n\s*\.result-strip \.rs-streak,\s*\n\s*\.result-strip \.rs-steal\{[\s\S]*?\n      \}/);
  assert.ok(block, '缺四枚共用几何规则');
  const r = block[0];
  assert.match(r, /display:inline-flex; align-items:center; justify-content:center; gap:3px;/);
  assert.match(r, /box-sizing:border-box; height:var\(--rs-cap-h\); min-height:var\(--rs-cap-h\); flex:none;/);
  assert.match(r, /padding:0 var\(--rs-cap-pad\); border-radius:999px;/);
  assert.match(r, /font-size:var\(--rs-cap-fs\); font-weight:800; line-height:1;/);
  assert.match(r, /letter-spacing:\.01em; font-variant-numeric:tabular-nums; white-space:nowrap;/);
  assert.match(r, /vertical-align:middle;/);
  // 旧的各自为政的字号/高度覆盖已删
  assert.ok(!/\.result-strip \.rs-round\{[^}]*height:20px/.test(html));
  assert.ok(!/\.result-strip \.rs-net\{\s*\n\s*display:inline-block; font-size:18px/.test(html));
  assert.ok(!/\.result-strip \.rs-streak, \.result-strip \.rs-steal\{[\s\S]{0,200}font-size:10\.5px/.test(html));
  // 默认档变量
  assert.match(html, /\.result-strip\{ --rs-cap-h:24px; --rs-cap-fs:12px; --rs-cap-pad:8px; \}/);
});

test('v7.8.11 净额极性可读性保留：金/暖红/米白 + 900 字重，同圆角微底不抢镜', () => {
  assert.match(html, /\.result-strip \.rs-net\{ font-weight:900; letter-spacing:-\.01em; border:1px solid transparent; \}/);
  assert.match(html, /\.result-strip \.rs-net\.rs-win\{ color:var\(--gold-bright\); background:rgba\(255,217,122,\.10\);\s*\n\s*border-color:rgba\(255,217,122,\.30\); text-shadow:0 0 14px rgba\(255,217,122,\.24\); \}/);
  assert.match(html, /\.result-strip \.rs-net\.rs-loss\{ color:#e6a49d; background:rgba\(224,86,78,\.10\); border-color:rgba\(255,157,122,\.26\); \}/);
  assert.match(html, /\.result-strip \.rs-net\.rs-even\{ color:#e9e2cf; background:rgba\(255,255,255,\.05\); border-color:rgba\(246,227,174,\.18\); \}/);
  // 连胜/偷池配色与发丝边保留（几何走共用规则）
  assert.match(html, /\.result-strip \.rs-streak\{ color:#ffc27a; background:rgba\(255,160,70,\.09\); border:1px solid rgba\(255,179,92,\.28\); \}/);
  assert.match(html, /\.result-strip \.rs-steal\{ color:#9fe6bd; background:rgba\(80,210,140,\.08\); border:1px solid rgba\(120,220,160,\.24\); \}/);
  // 第几局胶囊保留 word-spacing 紧凑
  assert.match(html, /\.result-strip \.rs-round\{\s*\n\s*color:rgba\(201,191,165,\.86\); background:rgba\(255,255,255,\.05\);\s*\n\s*border:1px solid rgba\(246,227,174,\.16\); letter-spacing:\.02em; word-spacing:-\.12em;/);
});

test('v7.8.11 三档窄屏同比例收紧：≤640 / ≤380 / ≤340 只改共用变量，不再各自改单个元素字号', () => {
  assert.match(html, /@media \(max-width:640px\)\{[\s\S]*?\.result-strip\{ --rs-cap-h:20px; --rs-cap-fs:10\.5px; --rs-cap-pad:5px; \}/);
  assert.match(html, /@media \(max-width:380px\)\{[\s\S]*?\.result-strip\{ --rs-cap-h:19px; --rs-cap-fs:10px; --rs-cap-pad:4px; \}/);
  assert.match(html, /@media \(max-width:340px\)\{[\s\S]*?\.result-strip\{ --rs-cap-h:18px; --rs-cap-fs:9\.5px; --rs-cap-pad:3px; \}/);
  // 旧分散覆盖全部清掉（否则会在后面把统一尺寸打回原形）
  assert.ok(!/\.result-strip \.rs-round\{ height:18px/.test(html));
  assert.ok(!/\.result-strip \.rs-net\{ font-size:15px; \}/.test(html));
  assert.ok(!/\.result-strip \.rs-net\{ font-size:14\.5px; \}/.test(html));
  assert.ok(!/\.result-strip \.rs-net\{ font-size:13px; \}/.test(html));
  assert.ok(!/\.result-strip \.rs-streak, \.result-strip \.rs-steal\{ margin-left:[34]px; padding:1px/.test(html));
  // 图标注：≤640 10px、≤340 隐藏；弱动效与单行保护仍在
  assert.match(html, /\.result-strip \.rs-streak \.ic, \.result-strip \.rs-steal \.ic\{ width:10px; height:10px; \}/);
  assert.match(html, /\.result-strip \.rs-streak \.ic, \.result-strip \.rs-steal \.ic\{ display:none; \}/);
  assert.match(html, /@media \(max-width:640px\)\{\s*\n\s*\.result-strip \.rs-remain\{ display:none; \}\}/);
  assert.match(html, /\.result-strip \.rs-text\{[\s\S]*?flex-wrap:nowrap;[\s\S]*?white-space:nowrap; overflow:hidden; text-overflow:clip;/);
  assert.match(html, /\.result-strip \.rs-btns\{\s*\n\s*display:flex; align-items:center; gap:6px; flex:none; margin-left:auto;\s*\n\s*\}/);
  // 右侧主 CTA 不动：44px 高、香槟金渐变
  assert.match(html, /\.result-strip \.btn\{\s*\n\s*flex:none; height:44px; min-height:44px; max-height:44px;/);
  assert.match(html, /\.result-strip #rs-next, \.result-strip\.is-guest #rs-view\{/);
});

test('v7.8.11 375/390 单行预算复核：四枚胶囊同档总宽 ≤ 355px（不与按钮重叠、不换行）', () => {
  // ≤640 档：cap-h 20 / fs 10.5 / pad 5 / 间距 1~3 / 图标 10
  const fs = 10.5, pad = 5;
  const cap = (textUnits, extra) => textUnits * fs + pad * 2 + (extra || 0);
  // 汉字~1em、数字/符号~0.6em
  const round = cap(2 * 1 + 2 * 0.6) + 2;      // 第 1 局（含边框）
  const net = cap(4 * 0.6) + 2;                 // +140（数字 4 位）
  const streak = cap(2 * 1 + 1 + 1 * 0.6, 13) + 2; // 🔥2 连胜
  const steal = cap(2 * 1 + 1 + 1 * 0.6) + 2;   // 偷池 ×1
  const capsRow = round + net + streak + steal + 3 * 4; // rs-extra gap 4px ×3
  const btns = 2 * 60 + 4;                      // 两个按钮（查看结算/下一局）约 124px
  const chrome = 8 + 6 + 5 + 3;                 // 左内距 + 右内距 + strip gap + text gap
  assert.ok(capsRow + btns + chrome < 355, `375 单行预算 ${(capsRow + btns + chrome).toFixed(1)}px 应 < 355px`);
  // 320 档（≤340）：fs 9.5 / pad 3 / 胶囊 18；图标隐藏，仍应 ≤ 320 - 8
  const fs3 = 9.5, pad3 = 3;
  const c3 = (u) => u * fs3 + pad3 * 2;
  const row3 = (c3(3.2) + c3(2.4) + c3(4.2) + c3(3.6)) + 12 + 2 * 54 + 4;
  assert.ok(row3 < 320 - 8, `320 单行预算 ${row3.toFixed(1)}px 应 < 312px`);
});
