// v7.0.9 昵称上限 5 字 / 胶囊收窄 / 旧 6 字兼容
// 宽度预算真算：解析 v7.0.9 CSS 块各档胶囊宽，按最坏内容断言文字列装得下；
// 长度校验真跑：从 index.html 抽 FUN_NAMES 与校验表达式逐项验。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const block = html.slice(html.indexOf('v7.0.9 昵称上限 5 字'), html.indexOf('v7.1.0 定版'));
assert.ok(block.length > 500, '缺 v7.0.9 CSS 块');

test('昵称输入上限 5 字：maxlength/提示/aria 同步，保存校验真跑', () => {
  assert.match(html, /id="inp-wname" type="text" maxlength="5"/);
  assert.match(html, /id="wname-hint">最多 5 个字<\/span>/);
  assert.match(html, /aria-label="昵称，最多 5 个字"/);
  assert.doesNotMatch(html, /maxlength="6"/);
  // 保存校验：>5 字且与已存不同 → 拒绝；旧 6 字未改动 → 放行
  assert.match(html, /if\(\[\.\.\.name\]\.length > 5 && name !== Prefs\.data\.name\)\{ toast\('昵称最多 5 个字'\); return false; \}/);
  const valid = (name, stored) => !([...name].length > 5 && name !== stored);
  assert.equal(valid('五字昵称啊', ''), true);
  assert.equal(valid('六个字昵称啊', ''), false);
  assert.equal(valid('六个字昵称啊', '六个字昵称啊'), true); // 旧昵称保留
  assert.equal(valid('另一个六字名', '六个字昵称啊'), false); // 改名须 ≤5
});

test('旧 6 字兼容：编辑提示、胶囊 .nm6 微缩、接收端不收紧', () => {
  assert.match(html, /最多 5 个字（旧昵称可保留，改名后按 5 字）/);
  assert.match(html, /const nmCls = nameLenCls\(p\.name\);/); // v7.1.0 字号阶梯，旧 6 字走 nm-len6
  // 房主入站仍只留 16 字协议安全上限，旧版客人 6 字不被拒
  assert.match(html, /const name = \(typeof msg\.name==='string' && msg\.name\.trim\(\) \? msg\.name : '玩家'\)\.slice\(0,16\);/);
});

test('胶囊收窄：解析各档宽度真算最坏预算（5字+12.3万+徽章，旧6字微缩装得下）', () => {
  const widths = [...block.matchAll(/\.seat \.plate,\.seat\.me \.plate\{ width:(\d+)px; \}/g)]
    .map(m => +m[1]);
  // 手机 128 / 桌面 150 / 162 / 172 / 182 / 矮屏 122 / 横屏 128
  assert.deepEqual(widths, [128, 150, 162, 172, 182, 122, 128]);
  // 每档 [胶囊宽, 内边距左右和, 头像, 间隙和, 徽章, 昵称字号, .nm6字号, 筹码字号]
  const tiers = [
    [128, 11, 27, 10, 19, 12, 10, 11.5],
    [150, 14, 32, 12, 20, 14, 12, 13],
    [162, 14, 34, 14, 21, 15, 13, 14],
    [172, 14, 36, 14, 22, 16, 14, 15],
    [182, 15, 38, 16, 23, 17, 15, 16],
    [122, 9, 25, 10, 17, 12, 10, 11],
    [128, 9, 25, 10, 18, 12.5, 11, 11.5],
  ];
  for (const [w, pad, av, gap, badge, nmFs, nm6Fs, chFs] of tiers) {
    const textCol = w - pad - av - gap - badge;
    assert.ok(5 * nmFs <= textCol, `${w} 档 5 字昵称 ${5 * nmFs} ≤ 文字列 ${textCol}`);
    assert.ok(6 * nm6Fs <= textCol, `${w} 档旧 6 字微缩 ${6 * nm6Fs} ≤ 文字列 ${textCol}`);
    assert.ok(3.1 * chFs <= textCol, `${w} 档筹码 12.3万 ≤ 文字列 ${textCol}`);
  }
  // .nm6 各档字号与预算表一致
  const nm6 = [...block.matchAll(/\.seat \.plate \.nm\.nm6\{ font-size:([\d.]+)px; \}/g)]
    .map(m => +m[1]);
  assert.deepEqual(nm6, [10, 12, 13, 14, 15, 10, 11]);
});

test('AI 与随机昵称池全在 5 字内', () => {
  const fun = html.match(/const FUN_NAMES = \[([^\]]+)\]/)[1]
    .split(',').map(s => s.trim().replace(/^'|'$/g, ''));
  assert.ok(fun.length >= 8);
  for (const n of fun) assert.ok([...n].length <= 5, `随机昵称 ${n} ≤5 字`);
  const ai = [...html.matchAll(/\b(?:steady|cannon|blind|fox|rich):\s+\{ name:'([^']+)'/g)]
    .map(m => m[1]);
  assert.deepEqual(ai, ['阿稳', '大炮', '闷神', '小狐', '豪哥']);
  for (const n of ai) assert.ok([...n].length <= 5, `AI 昵称 ${n} ≤5 字`);
});
