import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('昵称永不截断：名牌 .nm 无 max-width 省略钳制（桌面/手机/自己）', () => {
  assert.match(html, /\.seat \.plate \.nm,\.seat\.me \.plate \.nm\{ max-width:none; overflow:visible; text-overflow:clip; \}/);
  assert.doesNotMatch(html, /\.seat \.plate \.nm\{ max-width:(72|48)px/);
  assert.doesNotMatch(html, /\.seat\.me \.plate \.nm\{ max-width:62px/);
  // 昵称输入上限 6 字是预算前提
  assert.match(html, /id="inp-wname" type="text" maxlength="6"/);
});

test('昵称统一字号：无长度阶梯类/函数，名牌与结算名单全员同一字号', () => {
  assert.doesNotMatch(html, /function nmTierCls/);
  assert.doesNotMatch(html, /\.(nm|sd-name|cmp-name)\.n[567]\{/);
  assert.match(html, /const nmCls = 'nm';/);
  assert.match(html, /<span class="sd-name">/);
  // 统一字号按视口档（同屏全员一致）：手机 12 / 桌面 14 / ≥1280 15 / ≥1600 16
  assert.match(html, /\.seat \.plate \.nm\{\s*grid-area:nm;[^}]*font-size:12px;/);
  assert.match(html, /\.seat \.plate \.nm\{ font-size:14px; font-weight:800; \}/);
  assert.match(html, /\.seat \.plate \.nm\{ font-size:15px; \}/);
  assert.match(html, /\.seat \.plate \.nm\{ font-size:16px; \}/);
});

test('名牌宽度预算：统一字号下 6 字昵称+（你）+状态角标在钳宽内完整放得下', () => {
  // 最坏：≥1600 档字号 16，自己 9 字形；头像 30 + 状态 18+1 + 间隙 8×2 + 内边距 5+12
  const desktopMe = 9 * 16 + 30 + 19 + 16 + 17;
  const desktopOther = 6 * 16 + 30 + 19 + 16 + 17;
  // 手机字号 12：头像 23 + 状态 17+1 + 间隙 4×2 + 内边距 4+7
  const mobileMe = 9 * 12 + 23 + 18 + 8 + 11;
  const mobileOther = 6 * 12 + 23 + 18 + 8 + 11;
  assert.ok(desktopMe <= 232, `桌面自己名牌预算 ${desktopMe} ≤ 232`);
  assert.ok(desktopOther <= 196, `桌面他人名牌预算 ${desktopOther} ≤ 196`);
  assert.ok(mobileMe <= 176, `手机自己名牌预算 ${mobileMe} ≤ 176`);
  assert.ok(mobileOther <= 150, `手机他人名牌预算 ${mobileOther} ≤ 150`);
  assert.match(html, /\.seat\.me \.plate\{ max-width:min\(232px,96vw\); \}/);
  assert.match(html, /\.seat\.me \.plate\{ max-width:min\(176px,62vw\); \}/);
});

test('已亮牌提示贴手牌正上方（JS 锚定），不盖牌面', () => {
  assert.match(html, /function positionNearHandToast\(t\)/);
  assert.match(html, /a\.top - h - 10/);
  assert.match(html, /\.toast\.toast-near-hand\{top:auto;bottom:auto;/);
  assert.doesNotMatch(html, /toast-near-hand\{top:(30|34)%/);
  // 两处亮牌调用仍走 near-hand 通道，toast 本身不挡点击
  assert.equal((html.match(/toast\('已亮牌[^']*', 2600, true\)/g) || []).length, 2);
  assert.match(html, /\.toast\{[^}]*pointer-events:none;/);
});

const block = html.match(/\/\* @table-design-begin \*\/([\s\S]*?)\/\* @table-design-end \*\//)[1];
const { needCallAmount } = new Function(block + '; return { needCallAmount };')();

test('需跟金额：闷牌×1、看牌×2，加注后随单注更新', () => {
  assert.equal(needCallAmount(10, false), 10);
  assert.equal(needCallAmount(10, true), 20);
  assert.equal(needCallAmount(40, false), 40);   // 单注被加到 40
  assert.equal(needCallAmount(40, true), 80);
});

test('别人回合提示行常驻需跟金额，弃牌/观战不显示', () => {
  assert.match(html, /等待 <b>\$\{cur \? esc\(cur\.name\) : ''\}<\/b> 行动 · 你需跟 <b>\$\{need\}<\/b>/);
  assert.match(html, /if\(me && me\.inHand && !me\.folded\)\{[\s\S]{0,300}?needCallAmount\(view\.stake, me\.seen\)/);
  assert.match(html, /me\.chips < need \? ' · <b>筹码不够<\/b>'/);
  // 轮到我时按钮金额与需跟共用同一函数
  assert.match(html, /const cost = needCallAmount\(view\.stake, me\.seen\);/);
});
