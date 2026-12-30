import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('昵称永不截断：名牌 .nm 无 max-width 省略钳制（桌面/手机/自己）', () => {
  assert.match(html, /\.seat \.plate \.nm,\.seat\.me \.plate \.nm\{ max-width:none; overflow:visible; text-overflow:clip; \}/);
  assert.doesNotMatch(html, /\.seat \.plate \.nm\{ max-width:(72|48)px/);
  assert.doesNotMatch(html, /\.seat\.me \.plate \.nm\{ max-width:62px/);
  // 昵称输入上限 5 字是预算前提（v7.0.9 由 6 收至 5）
  assert.match(html, /id="inp-wname" type="text" maxlength="5"/);
});

test('昵称字号按字数自动收放（v7.1.0）：阶梯类/函数在位，结算名单统一字号', () => {
  assert.doesNotMatch(html, /function nmTierCls/);
  assert.match(html, /function nameFontScale\(len\)/);
  assert.match(html, /const nmCls = nameLenCls\(p\.name\);/);
  assert.match(html, /<span class="sd-name">/);
  assert.match(html, /--nm-base:12\.4px; width:116px;/);
});

test('名牌宽度预算：全桌等宽胶囊，6 字昵称+大筹码+已下在文字列内完整放得下（v7.0.6）', () => {
  // 每档：[胶囊宽, 内边距左右和, 头像, 间隙, 昵称字号, 筹码字号]
  const tiers = [
    [144, 13, 30, 7, 13, 12],   // 手机
    [168, 15, 34, 8, 14, 13],   // 桌面 641–1023
    [178, 15, 36, 8, 15, 14],   // ≥1024
    [188, 15, 38, 8, 16, 15],   // ≥1280
    [198, 15, 40, 8, 17, 16],   // ≥1600
  ];
  for (const [w, pad, av, gap, nmFs, chFs] of tiers) {
    const textCol = w - pad - av - gap;
    const nmW = 6 * nmFs; // 6 字昵称（自己不再加「（你）」）
    // 筹码行最坏两案取大：①12.3万+已下98765（6 位筹码走 d5 档 11px：
    // 3 数字 .6em+点 .3em+万 1em + 已下标签 2 字 .86em + 5 数字 .6em + 左内边距 8）
    // ②9999 全字号 + 已下段（d5 11px 同上后段）
    assert.ok(nmW <= textCol, `胶囊 ${w} 昵称 ${nmW} ≤ 文字列 ${textCol}`);
    const betSeg = 2 * .86 * 11 + 5 * .6 * 11 + 6;
    const chipsW = Math.max((3 * .6 + .3 + 1) * 11 + betSeg, 4 * .6 * chFs + betSeg);
    assert.ok(chipsW <= textCol, `胶囊 ${w} 筹码行 ${chipsW.toFixed(1)} ≤ 文字列 ${textCol}`);
  }
  assert.match(html, /width:144px; max-width:none;/);
  assert.match(html, /width:198px;/);
});

test('已亮牌提示贴手牌正上方（JS 锚定），不盖牌面', () => {
  assert.match(html, /function positionNearHandToast\(t, inSlot\)/);
  assert.match(html, /a\.top - h - 10/);
  assert.match(html, /\.toast\.toast-near-hand\{top:auto;bottom:auto;/);
  assert.doesNotMatch(html, /toast-near-hand\{top:(30|34)%/);
  // 三处亮牌调用（客人发送/房主亮牌/关结算回桌）仍走 near-hand 通道，toast 本身不挡点击
  assert.equal((html.match(/toast\('已亮牌', 2600, true\)/g) || []).length, 3);
  assert.match(html, /\.toast\{[^}]*pointer-events:none;/);
});

// v7.6.0 注释剥离：原 @table-design 标记块改以首尾函数为界（handLabelTier…icon 前）
const blockStart = html.indexOf('function handLabelTier(label)');
const block = html.slice(blockStart, html.indexOf('function icon(name, cls)', blockStart));
assert.ok(blockStart > 0 && block.includes('function needCallAmount'));
const { needCallAmount } = new Function(block + '; return { needCallAmount };')();

test('需跟金额：闷牌×1、看牌×2，加注后随单注更新', () => {
  assert.equal(needCallAmount(10, false), 10);
  assert.equal(needCallAmount(10, true), 20);
  assert.equal(needCallAmount(40, false), 40);   // 单注被加到 40
  assert.equal(needCallAmount(40, true), 80);
});

test('别人回合提示行常驻需跟金额，弃牌/观战不显示', () => {
  assert.match(html, /等待 <b class="hint-name">\$\{cur \? esc\(cur\.name\) : ''\}<\/b> · 需跟 <b>\$\{fmtChips\(need\)\}<\/b>/);
  assert.match(html, /if\(me && me\.inHand && !me\.folded\)\{[\s\S]{0,300}?needCallAmount\(view\.stake, me\.seen\)/);
  assert.match(html, /me\.chips < need \? ' · <b>筹码不够<\/b>'/);
  // 轮到我时按钮金额与需跟共用同一函数
  assert.match(html, /const cost = needCallAmount\(view\.stake, me\.seen\);/);
});
