// v7.1.6 用户定三条：首页改回两行等宽等高对称 / 决胜后底池不变小
// 且常显金光收束 / 已下药丸静态极简图标不随金额变化。其余 v7.1.5 保留。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// v7.6.0 注释剥离：以同槽轮换首条现标识符为界
const block = html.slice(html.indexOf('.seat-hand-label{ transform-origin:center bottom; }'));
assert.ok(block.length > 500, '缺同槽轮换/首页两行 CSS 块（v7.6.0 现标识符）');

test('首页两行：名片与单机按钮同宽同高、纵向排列、间距恒定', () => {
  assert.match(block, /\.home-main-row\{ max-width:380px; margin:0 auto; display:flex; flex-direction:column; gap:12px; \}/);
  assert.match(block, /#screen-home \.home-main-row \.id-card\{\s*max-width:none; width:100%; height:56px; min-height:56px;/);
  assert.match(block, /#screen-home \.home-main-row \.btn-start\{\s*width:100%; max-width:none; height:56px; min-height:56px;/);
  // 手机档两行同高 54，次行按钮同宽 380 对齐
  assert.match(block, /@media \(max-width:640px\)\{\s*\.home-main-row\{ gap:10px; \}\s*#screen-home \.home-main-row \.id-card,#screen-home \.home-main-row \.btn-start\{ height:54px; min-height:54px; \}/);
  assert.match(block, /#screen-home \.home-alt-row\{ max-width:380px; \}/);
  assert.doesNotMatch(html, /\.home-main-row:has\(#id-card/);
});

test('首页名片内容完整：头像 38、昵称 16px、编辑钮同排不挤压', () => {
  assert.match(block, /grid-template-columns:38px minmax\(0,1fr\) auto; gap:10px; padding:7px 8px 7px 10px;/);
  assert.match(block, /#screen-home \.home-main-row \.id-card \.avatar\{ width:38px; height:38px; font-size:16px; \}/);
  assert.match(block, /#screen-home \.home-main-row \.id-card-name\{ font-size:16px; \}/);
});

test('底池结算常显：settled 不淡出、不缩字号、筹码列同显不塌高', () => {
  assert.match(block, /\.table-center\.settled \.pot-amount,\.table-center\.settled \.pot-label\{ opacity:1; \}/);
  assert.match(block, /\.table-center\.settled \.pot-chips\{ display:flex; opacity:1; visibility:visible;/);
  assert.doesNotMatch(html, /\.table-center\.settled \.pot-amount\{ font-size:/);
  assert.doesNotMatch(html, /\.table-center\.settled \.pot-amount,\.table-center\.settled \.pot-label\{ opacity:0; \}/);
  // 结算期间显示最终底池（winAmount 口径不变），下一局重置
  assert.match(html, /view\.phase==='ended' \? \(parseInt\(view\.winAmount,10\) \|\| view\.pot\) : view\.pot/);
});

test('底池金光收束动画：微缩放+金辉缓升缓落定格，减弱动效关闭', () => {
  assert.match(block, /\.table-center\.settled \.pot-amount\{ animation:pot-settle-glow \.95s var\(--ease-io\) both; \}/);
  assert.match(block, /42%\{ transform:scale\(1\.025\); filter:brightness\(1\.16\)/);
  assert.match(block, /100%\{ transform:scale\(1\); filter:brightness\(1\); \}/);
  assert.match(block, /\.table-center\.settled \.pot-amount\{ animation:none !important; \}/);
  // 飞筹期间钉住、落地加 settled 的时序保留（动画在飞完后播）
  assert.match(html, /Game\.potCollectUntil = Date\.now\(\) \+ dur;/);
  assert.match(html, /c2\.classList\.add\('settled'\)/);
});

test('已下药丸图标：v7.4.11 与结算底池总额前同款 coin，全金额同款', () => {
  assert.match(html, /const BET_COIN_HTML = '<svg class="ic sm bet-coin" aria-hidden="true"><use href="#i-coin"\/><\/svg>';/);
  assert.match(html, /const betTxt = fmtPlateChips\(p\.totalBet\);/);
  assert.match(html, /<div class="bet-pill\$\{betTxt\.length>=5\?' d5':\(betTxt\.length===4\?' d4':''\)\}" aria-hidden="true">\$\{BET_COIN_HTML\}<span class="static-num">\$\{esc\(betTxt\)\}<\/span><\/div>/);
  assert.doesNotMatch(block, /\.seat \.bet-pill \.bet-coin::before\{/);
  assert.doesNotMatch(html, /betChipTier|betChipsHTML|_betTier|bet-chip-pop/);
});

test('其余 v7.1.5 保留：同槽轮换、620 等宽、结算条全文、胶囊间隙对称', () => {
  assert.match(block, /\.seat-hand-label\.swapped-out\{ opacity:0;/);
  assert.match(html, /\.result-strip\{ width:min\(620px, 100%\); \}/);
  assert.match(block, /\.result-strip \.rs-text\{\s*white-space:normal; overflow:visible;/);
  assert.match(block, /\.seat \.plate,\.seat\.me \.plate\{ padding-left:6px; max-width:122px; \}/);
  assert.doesNotMatch(html, /toast-dock/);
});
