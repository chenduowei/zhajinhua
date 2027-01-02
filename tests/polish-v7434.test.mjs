// v7.4.34：UI 锦上添花十条——不加新元素不占新空间，只改出现/消失方式
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('1 发牌 80ms 错峰：视觉/牌堆/发牌音同一公式', () => {
  assert.match(html, /el\.style\.animationDelay = \(\(k\*seatCount \+ s\)\*0\.08\*dScale\)\+'s';/);
  assert.match(html, /dealSeats\.length\*3\*80 \+ 420/);
  assert.match(html, /AudioFX\.deal\(\(k\*seatCount\+s\)\*0\.08\*dScale, pan\)/);
});

test('2 看牌 3D 翻转：透视收紧 480 + 时间轴错峰（看牌 340ms）且落定清除', () => {
  assert.match(html, /\.pcard\.flip-wrap\{ perspective:480px; \}/);
  assert.match(html, /const raDelay = raLive \? Math\.round\(ra\.startAt \+ i\*\(ra\.kind==='look' \? 340 : 70\) - Date\.now\(\)\) : 0;/);
  assert.match(html, /animation-delay:\$\{raDelay\}ms;--look-delay:\$\{raDelay\}ms/);
  assert.match(html, /el\.style\.animationDelay = ''; el\.style\.removeProperty\('--look-delay'\);/);
});

test('3 赢局焦点 + 4 弃牌倾斜压暗', () => {
  assert.match(html, /\.pcard\.win-glow \.face\{ box-shadow:0 0 0 2px var\(--gold-bright\), 0 0 30px/);
  assert.match(html, /\.table:has\(\.seat\.winner\) \.seat:not\(\.winner\) \.cards\{ filter:brightness\(\.76\) saturate\(\.78\); \}/);
  assert.match(html, /\.seat\.folded \.cards\{ transform:translateX\(-50%\) rotate\(-2\.5deg\) translateY\(2px\);/);
});

test('5 名牌呼吸光（不覆盖交接拍）+ 6 底池数字回弹收一档', () => {
  assert.match(html, /\.seat\.turn:not\(\.turn-in\) \.plate\{ animation:plate-breathe 2\.6s var\(--ease-io\) infinite; \}/);
  assert.match(html, /@keyframes plate-breathe/);
  assert.match(html, /\.pot-amount \.roll-strip\{ transition:transform \.58s cubic-bezier\(\.22,1\.32,\.36,1\); \}/);
});

test('7 比牌输家判定后缓沉降/缓翻，判定前不区别对待', () => {
  assert.match(html, /\.seat\.duel-loser \.cards\{ transform:translateX\(-50%\) rotate\(-2deg\) translateY\(2px\);/);
  assert.match(html, /transition:transform \.9s var\(--ease-io\), opacity \.9s var\(--ease-io\), filter \.9s var\(--ease-io\);/);
  assert.match(html, /seatIdx===srFlip\.loser && !reducedMotion\(\)/);
  assert.match(html, /n\.style\.transitionDuration = '820ms'/);
});

test('8 首页三牌依次落下扇开 + 10 结算金签微光扫过一次', () => {
  assert.match(html, /\.logo-cards \.pcard\{ animation:logo-fan-in \.72s cubic-bezier\(\.22,1\.12,\.36,1\) both; \}/);
  assert.match(html, /\.logo-cards \.pcard:nth-child\(3\)\{ --fan-r:14deg; --fan-y:10px; animation-delay:\.29s; \}/);
  assert.match(html, /@keyframes logo-fan-in/);
  assert.match(html, /#modal-mask\.open \.result-head \.result-hand::after\{ animation:gold-sheen 1\.1s var\(--ease-io\) \.35s both; \}/);
});

test('9 筹码落池 10ms 轻震：只震自己、末枚落点、尊重震动开关', () => {
  assert.match(html, /patterns:\{ tap:10, copy:14, chipLand:10,/);
  assert.match(html, /const mine = !!\(Game\.view && seatIdx===Game\.view\.you\);/);
  assert.match(html, /setTimeout\(\(\)=>Haptics\.play\('chipLand'\), Math\.round\(\(chips\.length-1\)\*stagger \+ 432\)\)/);
});

test('减弱动效整段关闭 + 版本 v7.8.12 / 协议 v7.2.0', () => {
  assert.match(html, /\.seat\.turn:not\(\.turn-in\) \.plate,\.logo-cards \.pcard,\s+#modal-mask\.open \.result-head \.result-hand::after\{ animation:none !important; \}/);
  assert.match(html, /const APP_VERSION = 'v7\.8\.12'/);
  assert.match(html, /const PROTO_VERSION = 'v7\.2\.0'/);
  assert.match(sw, /const VERSION = 'v7\.8\.12'/);
});
